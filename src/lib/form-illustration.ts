export function isAllowedFormIllustrationUrl(src: string): boolean {
  const value = src.trim();
  if (!value || value.includes("..") || value.includes("\\") || value.includes("://")) {
    return false;
  }
  return value.startsWith("/api/files/") && value.length > "/api/files/".length;
}

export function normalizeFormIllustrationUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (!value) return null;
  return isAllowedFormIllustrationUrl(value) ? value : null;
}
