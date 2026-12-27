type AccountChange = { from: string; to: string; readPassword: (account: string) => string };

export function nextLoginPassword(password: string, { from, to, readPassword }: AccountChange): string {
  const savedPassword = readPassword(to);
  if (savedPassword) return savedPassword;

  // A password filled in for the previous name does not belong to the new one, while a typed password stays.
  return password === readPassword(from) ? '' : password;
}
