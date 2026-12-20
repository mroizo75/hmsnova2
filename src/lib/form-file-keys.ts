/** Maks antall filer per filfelt i skjemautfylling. */
export const FORM_FILE_MAX_COUNT = 12;

/**
 * Leser fillagringsnøkler fra FormFieldValue.fileKey.
 * Ett vedlegg lagres som vanlig nøkkel. Flere lagres som JSON-array.
 */
export function parseFormFileKeys(fileKey: string | null | undefined): string[] {
  if (!fileKey) return [];
  const trimmed = fileKey.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith("[")) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
    } catch {
      return [];
    }
  }

  return [trimmed];
}

/** Skriver én nøkkel som tekst, eller flere som JSON-array. */
export function serializeFormFileKeys(keys: string[]): string | null {
  const unique = [...new Set(keys.map((key) => key.trim()).filter((key) => key.length > 0))];
  if (unique.length === 0) return null;
  if (unique.length === 1) return unique[0];
  return JSON.stringify(unique);
}

export function isFormImageKey(key: string): boolean {
  const ext = key.split(".").pop()?.toLowerCase();
  return ["jpg", "jpeg", "png", "gif", "webp", "heic", "heif"].includes(ext ?? "");
}
