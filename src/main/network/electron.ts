import { ipcMain } from 'electron';

import type * as Types from '@/types';

import Logger from '@/utils/logger';

import { broadcast } from '@/main/electron';
import { getDiagnosisDuration, isDiagnosisTarget } from '@/main/network/targets';

type RawDiagnosisResult = {
  domain: string;
  dns: { resolved: boolean; addresses: string[]; error: string | null };
  mtr: { executed: boolean; hops: Types.MtrHop[]; error: string | null };
};

type RawFullReport = {
  timestamp: string;
  localNetwork: unknown;
  diagnosis: RawDiagnosisResult[];
};

// networkdiagnosistool ships without types; these are the parts this module uses.
type DiagnosisToolInstance = { run: (onProgress: (progress: Types.ProgressData) => void) => Promise<RawFullReport>; cancel?: () => void };

type DiagnosisToolConstructor = new (domains: string[], duration: number) => DiagnosisToolInstance;

let diagnosisTool: DiagnosisToolConstructor | null = null;
let activeTool: DiagnosisToolInstance | null = null;

async function loadTool() {
  if (diagnosisTool) return diagnosisTool;

  try {
    const createdRequire = await import(/* webpackIgnore: true */ 'module').then((module) => module.createRequire).then((createRequire) => createRequire(import.meta.url));
    const loaded = createdRequire('networkdiagnosistool') as DiagnosisToolConstructor | { default: DiagnosisToolConstructor };
    diagnosisTool = 'default' in loaded ? loaded.default : loaded;
    return diagnosisTool;
  } catch (e1) {
    const errorMessage = e1 instanceof Error ? e1.message : String(e1);
    new Logger('NETWORK_DIAGNOSIS_TOOL').warn(`Loading networkdiagnosistool via createRequire failed, trying dynamic import: ${errorMessage}`);

    try {
      // @ts-expect-error - No types for networkdiagnosistool
      const { default: module } = await import('networkdiagnosistool');

      diagnosisTool = (module.default || module) as DiagnosisToolConstructor;
      return diagnosisTool;
    } catch (e2) {
      const errorMessage = e2 instanceof Error ? e2.message : String(e2);
      new Logger('NETWORK_DIAGNOSIS_TOOL').error(`Failed to load networkdiagnosistool via all methods: ${errorMessage}`);
      throw new Error(`Tool loading failed: ${errorMessage}`);
    }
  }
}

export function registerNetworkHandlers(): void {
  ipcMain.handle('run-network-diagnosis', async (event, params: { domains: string[]; duration?: number }): Promise<Types.FullReport | { error: string }> => {
    const sender = event.sender;
    const domains = Array.from(new Set(params.domains)).filter(isDiagnosisTarget);
    const duration = getDiagnosisDuration(params.duration);
    new Logger('NETWORK_DIAGNOSIS_TOOL').info(`Running network diagnosis for ${domains.length} domains (${duration}s)`);

    try {
      const Tool = await loadTool();

      if (!Tool) {
        new Logger('NETWORK_DIAGNOSIS_TOOL').error('Network diagnosis tool load failed: check node_modules');
        return { error: 'Network diagnosis tool could not be loaded. Please check node_modules.' };
      }

      if (activeTool) {
        try {
          activeTool.cancel?.();
        } catch {
          // An old diagnosis that cannot be stopped must not keep the new one from starting.
        }
      }

      return new Promise<Types.FullReport | { error: string }>((resolve) => {
        try {
          const tool = new Tool(domains, duration);
          activeTool = tool;

          tool
            .run((progress: Types.ProgressData) => {
              if (!sender.isDestroyed()) {
                sender.send('network-diagnosis-progress', progress);
              }
            })
            .then((rawReport: RawFullReport) => {
              activeTool = null;

              resolve({
                ...rawReport,
                diagnosis: rawReport.diagnosis.map((item) => ({
                  domain: item.domain,
                  dns: { isResolved: item.dns.resolved, addresses: item.dns.addresses, error: item.dns.error },
                  mtr: { isExecuted: item.mtr.executed, hops: item.mtr.hops, error: item.mtr.error },
                })),
              });
            })
            .catch((e: unknown) => {
              activeTool = null;
              const errorMessage = e instanceof Error ? e.message : String(e);
              new Logger('NETWORK_DIAGNOSIS_TOOL').error(`Diagnosis execution error: ${errorMessage}`);
              resolve({ error: errorMessage });
            });
        } catch (e) {
          activeTool = null;
          const errorMessage = e instanceof Error ? e.message : String(e);
          new Logger('NETWORK_DIAGNOSIS_TOOL').error(`Tool instantiation error: ${errorMessage}`);
          resolve({ error: errorMessage });
        }
      });
    } catch (e) {
      const errorMessage = e instanceof Error ? e.message : String(e);
      return { error: errorMessage };
    }
  });

  ipcMain.on('cancel-network-diagnosis', () => {
    if (activeTool) {
      activeTool.cancel?.();
      activeTool = null;
    }
  });

  ipcMain.on('request-sfu-diagnosis', () => {
    broadcast('request-sfu-diagnosis');
  });

  ipcMain.on('sfu-diagnosis-response', (_, info: Types.SfuDiagnosisInfo | null) => {
    broadcast('sfu-diagnosis-response', info);
  });
}
