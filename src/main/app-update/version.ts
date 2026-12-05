function parseVersion(version: string): { numbers: number[]; prerelease: string } {
  const [release, ...rest] = version.split('-');
  return { numbers: release.split('.').map((part) => Number(part) || 0), prerelease: rest.join('-') };
}

export function compareVersions(a: string, b: string): number {
  const left = parseVersion(a);
  const right = parseVersion(b);

  for (let i = 0; i < 3; i++) {
    const difference = (left.numbers[i] ?? 0) - (right.numbers[i] ?? 0);
    if (difference !== 0) return difference;
  }

  if (left.prerelease === right.prerelease) return 0;
  if (!left.prerelease) return 1;
  if (!right.prerelease) return -1;
  return left.prerelease < right.prerelease ? -1 : 1;
}

// A minor update keeps the first and middle numbers; Main Service's SERVER_ALLOWED_VERSION still accepts the running version.
export function isMinorUpdate(current: string, next: string): boolean {
  const [currentMajor, currentMinor] = parseVersion(current).numbers;
  const [nextMajor, nextMinor] = parseVersion(next).numbers;
  return currentMajor === nextMajor && currentMinor === nextMinor;
}

export function isInstallFailed(current: string, pending: string | null): boolean {
  if (pending === null) return false;
  return compareVersions(current, pending) < 0;
}
