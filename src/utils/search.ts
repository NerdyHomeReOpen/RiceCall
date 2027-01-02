export function isSearchMatch(texts: (string | null | undefined)[], query: string): boolean {
  const keyword = query.trim().toLowerCase();
  return texts.some((text) => text?.toLowerCase().includes(keyword));
}
