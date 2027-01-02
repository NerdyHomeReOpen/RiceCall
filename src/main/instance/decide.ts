export type SecondInstanceDecision = { kind: 'deep-link'; url: string } | { kind: 'open'; profile: string } | { kind: 'focus' };

const MAX_PROFILE_NUMBER = 10;
export const AUTO_INSTANCE_FLAG = '--auto-instance';

export function nextProfile(profile: string): string | null {
  if (profile === 'default') return '2';
  if (!/^\d+$/.test(profile)) return null;
  const next = Number(profile) + 1;
  return next <= MAX_PROFILE_NUMBER ? String(next) : null;
}

export function findDeepLink(argv: string[]): string | undefined {
  return argv.find((arg) => arg.startsWith('ricecall://'));
}

export function decideSecondInstance(argv: string[], profile: string): SecondInstanceDecision {
  const url = findDeepLink(argv);
  if (url) return { kind: 'deep-link', url };
  const isProfileChosen = argv.some((arg) => arg.startsWith('--profile=')) && !argv.includes(AUTO_INSTANCE_FLAG);
  const next = isProfileChosen ? null : nextProfile(profile);
  return next ? { kind: 'open', profile: next } : { kind: 'focus' };
}
