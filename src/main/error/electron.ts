import { ipcMain } from 'electron';

import Logger from '@/utils/logger';
import { Env } from '@/utils/env';

import { createPopup } from '@/main/electron';

export function registerErrorHandlers(): void {
  ipcMain.on('error-submit', (_, errorId: string, error: Error) => {
    const errorSubmissionUrl = Env.get().ERROR_SUBMISSION_URL;
    if (!errorSubmissionUrl) return;

    fetch(errorSubmissionUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        content: null,
        embeds: [
          {
            title: 'Error Submission',
            color: 14286900,
            fields: [
              { name: 'Error Message', value: JSON.stringify(error.message) || 'Unknown', inline: true },
              { name: 'Error Cause', value: JSON.stringify(error.cause) || 'Unknown', inline: true },
              { name: 'Error Detail', value: JSON.stringify(error.stack) || 'Unknown' },
            ],
            footer: {
              text: `Error ID: ${errorId}`,
            },
            timestamp: new Date().toISOString(),
          },
        ],
        attachments: [],
      }),
    })
      .then((response) => {
        if (response.ok) {
          new Logger('ERROR').info(`Error(${errorId}) submitted: ${error.message}`);
        } else {
          new Logger('ERROR').error(`Error(${errorId}) submit failed: ${response.statusText}`);
        }
      })
      .catch((e: unknown) => {
        const errorMessage = e instanceof Error ? e.message : String(e);
        new Logger('ERROR').error(`Error(${errorId}) submit failed: ${errorMessage}`);
      });
  });

  ipcMain.handle('webRTC-error', async (_, formData: { signalState: string; userId: string; channelId: string; info?: unknown }) => {
    return new Promise((resolve) => {
      const errorSubmissionUrl = Env.get().ERROR_SUBMISSION_URL;
      if (!errorSubmissionUrl) return;

      if (formData.signalState === 'disconnected') {
        createPopup('rtcDisconnect', `rtcDisconnect-${Date.now()}`, formData);
      }

      const fields = [
        { name: 'user-id', value: formData.userId },
        { name: 'channel-id', value: formData.channelId },
        { name: 'webrtc-signal', value: formData.signalState },
      ];

      if (formData.info) {
        fields.push({
          name: 'webrtc-info',
          value: JSON.stringify(formData.info, null, 2).substring(0, 1024),
        });
      }

      fetch(errorSubmissionUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          content: null,
          embeds: [
            {
              color: 0xffd089,
              timestamp: new Date().toISOString(),
              fields: fields,
            },
          ],
        }),
      })
        .then((response) => {
          if (response.ok) {
            new Logger('SYSTEM').info(`WebRTC signal log sent to Discord: User(${formData.userId}) Channel(${formData.channelId}) state=${formData.signalState}`);
          } else {
            new Logger('SYSTEM').error(`Failed to send WebRTC signal log to Discord: ${response.statusText}`);
          }
        })
        .catch((error: unknown) => {
          new Logger('SYSTEM').error(`Failed to send WebRTC signal log to Discord: ${error instanceof Error ? error.message : String(error)}`);
        });

      resolve(true);
    });
  });
}
