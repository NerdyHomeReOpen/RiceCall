type DownloadEvents = {
  on(event: string, listener: (...args: never[]) => void): unknown;
  off(event: string, listener: (...args: never[]) => void): unknown;
};

// Returns a function that removes the listeners, so a later download during use cannot trigger the startup install.
export function watchDownload(updater: DownloadEvents, callbacks: { onProgress: (percent: number) => void; onDownloaded: () => void; onError: (message: string) => void }): () => void {
  const onProgress = (progress: { percent: number }) => callbacks.onProgress(progress.percent);
  const onDownloaded = () => callbacks.onDownloaded();
  const onError = (error: Error) => callbacks.onError(error.message);
  updater.on('download-progress', onProgress);
  updater.on('update-downloaded', onDownloaded);
  updater.on('error', onError);

  return () => {
    updater.off('download-progress', onProgress);
    updater.off('update-downloaded', onDownloaded);
    updater.off('error', onError);
  };
}
