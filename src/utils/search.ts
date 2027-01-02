export function isMatch(query: string, names: string[]): boolean {
  return names.some((name) => name.toLowerCase().includes(query.toLowerCase()));
}
