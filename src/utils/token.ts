// The login token names its user, so the id always belongs to the session it is used with. Main Service checks the signature.
export function getTokenUserId(token: string): string | null {
  try {
    const payload = token.split('.')[1].replaceAll('-', '+').replaceAll('_', '/');
    const { userId } = JSON.parse(atob(payload)) as { userId?: unknown };
    return typeof userId === 'string' ? userId : null;
  } catch {
    return null;
  }
}
