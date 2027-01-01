import React, { useState, useEffect, useCallback, useRef } from 'react';
import { FaCheckCircle, FaArrowRight, FaSpinner, FaNetworkWired, FaServer, FaCloud } from 'react-icons/fa';
import { useTranslation } from 'react-i18next';

import * as ipc from '@/main/ipc';

import type * as Types from '@/types';

import { useAppSelector } from '@/hooks/useStore';

import { Env } from '@/utils/env';
import { isElectron } from '@/utils/platform';

type NetworkDiagnosisPopupProps = Types.PopupProps<'networkDiagnosis'>;

function getLossClassName(loss: number): string {
  if (loss > 10) return 'text-text-warning';
  if (loss > 0) return 'text-status-warning';
  return 'text-status-success';
}

const STAGES: Types.Stage[] = [
  { id: 'init', labelKey: 'diagnosis-initialize', icon: <FaNetworkWired />, status: 'pending' },
  { id: 'domain', labelKey: 'diagnosis-api-ws-test', icon: <FaCloud />, status: 'pending' },
  { id: 'sfuInfo', labelKey: 'diagnosis-sfu-check', icon: <FaServer />, status: 'pending' },
  { id: 'sfuTest', labelKey: 'diagnosis-sfu-test', icon: <FaCheckCircle />, status: 'pending' },
];

const NetworkDiagnosisPopup: React.FC<NetworkDiagnosisPopupProps> = React.memo(({ id }) => {
  const { t } = useTranslation();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const currentChannelId = useAppSelector((state) => state.user.data.currentChannelId);
  const [isVoiceSkipped, setIsVoiceSkipped] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [progress, setProgress] = useState({ current: 0, cycle: 0, totalCycles: 0 });
  const [activeTab, setActiveTab] = useState<'logs' | 'reports'>('logs');
  const [reports, setReports] = useState<{ domain?: Types.DiagnosisResult[]; sfu?: Types.DiagnosisResult[] }>({});
  const [stages, setStages] = useState<Types.Stage[]>(STAGES);

  const addLog = useCallback((message: string) => {
    setLogs((prev) => [...prev, `[${new Date().toLocaleTimeString()}] ${message}`]);
  }, []);

  const updateStage = useCallback((id: string, status: Types.StepStatus) => {
    setStages((prev) => prev.map((s) => (s.id === id ? { ...s, status } : s)));
  }, []);

  const runDiagnosis = useCallback(
    async (domains: string[], duration: number = 3): Promise<Types.FullReport | null> => {
      addLog(`Starting diagnosis for: ${domains.join(', ')}`);
      setProgress({ current: 0, cycle: 0, totalCycles: duration });

      try {
        const report = await ipc.networkDiagnosis.run({ domains, duration });
        const reportError = report && 'error' in report ? (report as Types.ReportError).error : null;

        if (reportError) {
          addLog(`Diagnosis error: ${reportError}`);
          return null;
        }

        return report as Types.FullReport;
      } catch (e) {
        const errorMessage = e instanceof Error ? e.message : String(e);
        addLog(`IPC Error: ${errorMessage}`);
        return null;
      }
    },
    [addLog],
  );

  const handleStartTestClick = useCallback(async () => {
    if (isTesting) return;
    setIsTesting(true);
    setLogs([]);
    setReports({});
    setProgress({ current: 0, cycle: 0, totalCycles: 0 });
    setIsVoiceSkipped(false);
    setActiveTab('logs');
    setStages((prev) => prev.map((s) => ({ ...s, status: 'pending' })));
    addLog('Starting Network Diagnosis');
    updateStage('init', 'active');
    const environment = Env.get();

    const getDomain = (url: string) => {
      try {
        return new URL(url).hostname;
      } catch {
        return url;
      }
    };

    const apiDomain = getDomain(environment.MAIN_SERVICE_URL);
    const wsDomain = getDomain(environment.MAIN_SERVICE_WS_URL);
    updateStage('init', 'completed');
    updateStage('domain', 'active');
    const domains = Array.from(new Set([apiDomain, wsDomain])).filter(Boolean);

    setReports((prev) => ({
      ...prev,
      domain: domains.map((d) => ({
        domain: d,
        dns: { isResolved: false, addresses: [], error: null },
        mtr: { isExecuted: false, hops: [], error: null },
      })),
    }));

    const report1 = await runDiagnosis(domains, 3);

    if (report1) {
      setReports((prev) => ({ ...prev, domain: report1.diagnosis }));
      addLog('--- Domain Diagnosis Completed ---');
      updateStage('domain', 'completed');
    } else {
      updateStage('domain', 'failed');
    }

    // Only a channel has a connection for the voice, and the diagnosis must not take the user into one.
    if (!currentChannelId) {
      addLog(t('diagnosis-join-channel-hint'));
      setIsVoiceSkipped(true);
      setActiveTab('reports');
      addLog(t('diagnosis-finished'));
      setIsTesting(false);
      return;
    }

    addLog('Checking SFU Connection...');
    updateStage('sfuInfo', 'active');

    try {
      const unsubscribe = ipc.sfuDiagnosis.onResponse((info) => {
        unsubscribe();

        if (info?.ip) {
          const sfuIp = info.ip;
          addLog(`SFU found: ${sfuIp}:${info.port ?? ''}`);
          updateStage('sfuInfo', 'completed');
          updateStage('sfuTest', 'active');
          addLog(`Starting diagnosis for SFU: ${sfuIp}`);

          setReports((prev) => ({
            ...prev,
            sfu: [
              {
                domain: sfuIp,
                dns: { isResolved: true, addresses: [sfuIp], error: null },
                mtr: { isExecuted: false, hops: [], error: null },
              },
            ],
          }));

          runDiagnosis([sfuIp], 5).then((report2) => {
            if (report2) {
              setReports((prev) => ({ ...prev, sfu: report2.diagnosis }));
              updateStage('sfuTest', 'completed');
              setActiveTab('reports');
            } else {
              updateStage('sfuTest', 'failed');
            }

            addLog(t('diagnosis-finished'));
            setIsTesting(false);
          });
        } else {
          addLog('No SFU found.');
          updateStage('sfuInfo', 'failed');
          addLog('Skipping SFU test.');
          updateStage('sfuTest', 'failed');
          setActiveTab('reports');
          addLog(t('diagnosis-finished'));
          setIsTesting(false);
        }
      });

      ipc.sfuDiagnosis.request();
    } catch (e) {
      const errorMessage = e instanceof Error ? e.message : String(e);
      addLog(`Error requesting SFU info: ${errorMessage}`);
      updateStage('sfuInfo', 'failed');
      setIsTesting(false);
    }
  }, [isTesting, currentChannelId, addLog, t, updateStage, runDiagnosis]);

  const handleExportReportClick = useCallback(() => {
    if (logs.length === 0) return;
    const timestamp = new Date().toLocaleString();
    let content = `RiceCall Network Diagnosis Report\n`;
    content += `Generated: ${timestamp}\n`;
    content += `==========================================\n\n`;
    content += `--- DIAGNOSIS LOGS ---\n`;
    content += logs.join('\n');
    content += `\n\n`;

    if (reports.domain) {
      content += `--- API / WEBSOCKET SERVER REPORT ---\n`;

      reports.domain.forEach((result) => {
        content += `Target: ${result.domain} (${result.dns.addresses.join(', ') || 'DNS Failed'})\n`;

        if (result.mtr.isExecuted) {
          content += `Hop | Host                 | Loss% | Min   | Max   | Avg\n`;

          result.mtr.hops.forEach((hop, hopIndex) => {
            content += `${String(hop.hop || hopIndex + 1).padEnd(3)} | ${String(hop.host || hop.ip).padEnd(20)} | ${String(hop.loss + '%').padEnd(5)} | ${String(hop.best + 'ms').padEnd(5)} | ${String(hop.worst + 'ms').padEnd(5)} | ${hop.avg}ms\n`;
          });
        } else {
          content += `MTR Error: ${result.mtr.error}\n`;
        }

        content += `\n`;
      });
    }

    if (reports.sfu) {
      content += `--- SFU (VOICE/VIDEO) SERVER REPORT ---\n`;

      reports.sfu.forEach((result) => {
        content += `Target: ${result.domain}\n`;

        if (result.mtr.isExecuted) {
          content += `Hop | Host                 | Loss% | Min   | Max   | Avg\n`;

          result.mtr.hops.forEach((hop, hopIndex) => {
            content += `${String(hop.hop || hopIndex + 1).padEnd(3)} | ${String(hop.host || hop.ip).padEnd(20)} | ${String(hop.loss + '%').padEnd(5)} | ${String(hop.best + 'ms').padEnd(5)} | ${String(hop.worst + 'ms').padEnd(5)} | ${hop.avg}ms\n`;
          });
        } else {
          content += `MTR Error: ${result.mtr.error}\n`;
        }

        content += `\n`;
      });
    }

    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `RiceCall_Diagnosis_${new Date().getTime()}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [logs, reports]);

  const handleCloseButtonClick = useCallback(() => {
    ipc.popup.close(id);
  }, [id]);

  const handleTabLogsClick = useCallback(() => setActiveTab('logs'), []);
  const handleTabReportsClick = useCallback(() => setActiveTab('reports'), []);

  useEffect(() => {
    if (scrollRef.current && activeTab === 'logs') {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs, activeTab]);

  useEffect(() => {
    const unsubscribe = ipc.networkDiagnosis.onProgress((progress: Types.ProgressData) => {
      const { step, cycle, totalCycles, hops, domain } = progress;
      if (step !== 'mtr_ping_progress' || cycle === undefined || totalCycles === undefined) return;
      const percentage = Math.round((cycle / totalCycles) * 100);
      setProgress({ current: percentage, cycle, totalCycles });

      if (hops && domain) {
        setReports((prev) => {
          const isSfu = prev.sfu?.some((r) => r.domain === domain);
          const updateTarget = (list?: Types.DiagnosisResult[]) => list?.map((r) => (r.domain === domain ? { ...r, mtr: { ...r.mtr, isExecuted: true, hops } } : r));
          if (isSfu) return { ...prev, sfu: updateTarget(prev.sfu) };
          return { ...prev, domain: updateTarget(prev.domain) };
        });
      }
    });

    return () => unsubscribe();
  }, []);

  const renderVisualProgress = () => (
    <div className="flex gap-[4px] items-stretch justify-between py-[12px] px-[14px] mb-[4px] bg-popup-background border border-border rounded-[8px]">
      {stages.map((stage, index) => (
        <React.Fragment key={stage.id}>
          <div
            className={`relative flex flex-1 flex-col gap-[6px] items-center min-w-0 transition-[opacity] duration-200 ease-[ease] ${stage.status === 'active' || stage.status === 'completed' ? 'opacity-100' : 'opacity-50'}`}
          >
            <div className="flex flex-row gap-[8px] items-center justify-center w-full min-h-[40px]">
              <div
                className={`flex shrink-0 items-center justify-center w-[40px] h-[40px] text-[20px] transition-[color] duration-200 ease-[ease] ${
                  { active: 'text-text-link', completed: 'text-status-success', failed: 'text-text-warning', pending: 'text-text-color-quaternary' }[stage.status]
                }`}
              >
                {stage.status === 'active' ? <FaSpinner className="animate-spin" /> : stage.icon}
              </div>
            </div>
            <div
              className={`max-w-full overflow-hidden text-ellipsis text-[9px] font-semibold text-center whitespace-nowrap ${stage.status === 'active' || stage.status === 'completed' ? 'text-text-color-secondary' : 'text-text-color-quaternary'}`}
            >
              {t(stage.labelKey)}
            </div>
            {stage.status === 'active' && (stage.id === 'domain' || stage.id === 'sfuTest') && (
              <span className="absolute bottom-[13px] shrink-0 text-[8px] text-text-link whitespace-nowrap">
                {progress.cycle}/{progress.totalCycles}
              </span>
            )}
          </div>
          {index < stages.length - 1 && (
            <div
              className={`flex flex-[0_0_24px] items-center justify-center text-[11px] transition-[color] duration-200 ease-[ease] ${stage.status === 'completed' ? 'text-status-success' : 'text-border'}`}
            >
              <FaArrowRight />
            </div>
          )}
        </React.Fragment>
      ))}
    </div>
  );

  // Without a reason, a test that runs has not come to this server yet.
  const renderMissingReport = ({ dns, mtr }: Types.DiagnosisResult) => {
    const error = mtr.error ?? dns.error ?? (isTesting ? null : 'Unknown error');
    if (error) return <div className="p-[10px] text-[10px] text-text-warning">MTR Error: {error}</div>;
    return <div className="p-[10px] text-[10px] text-text-color-quaternary">{t('diagnosis-in-progress')}</div>;
  };

  const renderDiagnosisResult = (results?: Types.DiagnosisResult[]) => {
    if (!results) return null;

    return results.map((result, index) => (
      <div key={index} className="p-[12px] mb-[14px] overflow-x-scroll bg-popup-background border border-border rounded-[8px]">
        <div className="sticky top-0 left-0 flex items-center justify-between pb-[6px] mb-[8px] text-[12px] font-semibold text-text-link border-b border-border">
          <span>Target: {result.domain}</span>
          {result.dns.isResolved && <span className="text-[10px] font-normal text-text-color-quaternary">{result.dns.addresses[0]}</span>}
        </div>
        {result.mtr.isExecuted ? (
          <table className="w-full text-[10px] text-text-color-secondary border-collapse [&_th]:py-[6px] [&_th]:px-[8px] [&_th]:font-medium [&_th]:text-text-color [&_th]:text-left [&_th]:border-b [&_th]:border-border [&_td]:py-[6px] [&_td]:px-[8px] [&_td]:border-b [&_td]:border-border [&_tr:last-child_td]:[border-bottom:none]">
            <thead>
              <tr>
                <th>Hop</th>
                <th>Host</th>
                <th>Loss%</th>
                <th>Min</th>
                <th>Max</th>
                <th>Avg</th>
              </tr>
            </thead>
            <tbody>
              {result.mtr.hops.map((hop, hopIndex) => (
                <tr key={hopIndex}>
                  <td>{hop.hop || hopIndex + 1}</td>
                  <td className="max-w-[180px] overflow-hidden text-ellipsis whitespace-nowrap" data-tooltip={hop.host || hop.ip}>
                    {hop.host || hop.ip}
                  </td>
                  <td className={getLossClassName(hop.loss)}>{hop.loss}%</td>
                  <td>{hop.best}ms</td>
                  <td>{hop.worst}ms</td>
                  <td>{hop.avg}ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          renderMissingReport(result)
        )}
      </div>
    ));
  };

  if (!isElectron()) {
    return (
      <div className="popup-wrapper">
        <div className="popup-body flex flex-col gap-[20px] items-center justify-center h-full">
          <div className="text-[16px] font-bold text-text-color-tertiary">{t('app-only-feature')}</div>
        </div>
        <div className="popup-footer">
          <div className="button" onClick={handleCloseButtonClick}>
            {t('close')}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="popup-wrapper">
      <div className="popup-body">
        <div className="flex flex-col gap-[14px] w-full h-full min-h-0 py-[16px] px-[20px] overflow-hidden">
          <div className="flex items-center justify-between mb-[2px]">
            <h2 className="text-[14px] font-semibold text-text-color">{t('network-diagnosis')}</h2>
          </div>
          {renderVisualProgress()}
          <div className="popup-tabs h-[28px] shrink-0 mb-[10px]" role="tablist">
            <div className="popup-tab gap-[6px]" onClick={handleTabLogsClick} role="tab" aria-selected={activeTab === 'logs'}>
              {t('diagnosis-logs')}
            </div>
            <div className="popup-tab gap-[6px]" onClick={handleTabReportsClick} role="tab" aria-selected={activeTab === 'reports'}>
              {t('diagnosis-reports')}
              {(reports.domain || reports.sfu) && <span className="shrink-0 w-[6px] h-[6px] bg-status-success rounded-[50%]" aria-hidden />}
            </div>
          </div>
          <div className="flex flex-1 flex-col min-h-0 overflow-hidden">
            {activeTab === 'logs' ? (
              <div
                ref={scrollRef}
                className="flex-1 p-[12px] overflow-y-auto [font-family:ui-monospace,monospace] text-[10px] text-text-color-secondary whitespace-pre-wrap select-text bg-popup-background border border-border rounded-[6px] focus:outline-none"
                tabIndex={0}
              >
                {logs.length === 0 ? (
                  <div className="text-text-color-quaternary">{t('diagnosis-start-hint')}</div>
                ) : (
                  logs.map((log, i) => (
                    <div key={i} className="pb-[4px] mb-[4px] text-text-color-secondary border-b border-border">
                      {log}
                    </div>
                  ))
                )}
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto select-text rounded-[6px]">
                {!reports.domain && !reports.sfu && <div className="text-[10px] text-text-color-quaternary">{t('diagnosis-start-hint')}</div>}
                {reports.domain && (
                  <>
                    <div className="flex gap-[8px] items-center mb-[10px] text-[10px] font-semibold text-text-color-tertiary">
                      <FaCloud /> API / WEBSOCKET SERVER
                    </div>
                    {renderDiagnosisResult(reports.domain)}
                  </>
                )}
                {(reports.sfu || isVoiceSkipped) && (
                  <>
                    <div className="flex gap-[8px] items-center mt-[18px] mb-[10px] text-[10px] font-semibold text-text-color-tertiary first:mt-0">
                      <FaServer /> SFU (VOICE/VIDEO) SERVER
                    </div>
                    {isVoiceSkipped ? <div className="p-[10px] text-[10px] text-text-color-quaternary">{t('diagnosis-join-channel-hint')}</div> : renderDiagnosisResult(reports.sfu)}
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="popup-footer">
        <div className={`button mr-auto ${logs.length === 0 || isTesting ? 'disabled' : ''}`} onClick={handleExportReportClick}>
          {t('export-report')}
        </div>
        <div className={`button ${isTesting ? 'disabled' : ''}`} onClick={handleStartTestClick}>
          {isTesting ? t('testing') : t('start-test')}
        </div>
        <div className="button" onClick={handleCloseButtonClick}>
          {t('close')}
        </div>
      </div>
    </div>
  );
});

NetworkDiagnosisPopup.displayName = 'NetworkDiagnosisPopup';

export default NetworkDiagnosisPopup;
