export function discoveryNamePattern(search: string): string {
  return search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
