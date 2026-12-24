const IMAGE_MAX_BYTES = 8 * 1024 * 1024;
const DOCUMENT_MAX_BYTES = 25 * 1024 * 1024;

const IMAGE_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);
const DOCUMENT_MIME = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

export function isRoutineImageMime(mime: string): boolean {
  return IMAGE_MIME.has(mime);
}

export function validateRoutineImageFile(file: { size: number; type: string; name: string }): {
  code: string;
  message: string;
} | null {
  if (!file.name?.trim()) {
    return { code: "MISSING_FILE", message: "Velg et bilde." };
  }
  if (file.size <= 0) {
    return { code: "EMPTY_FILE", message: "Filen er tom." };
  }
  if (file.size > IMAGE_MAX_BYTES) {
    return { code: "FILE_TOO_LARGE", message: "Bildet er for stort (maks 8 MB)." };
  }
  const mime = (file.type || "").trim();
  if (!IMAGE_MIME.has(mime)) {
    return { code: "UNSUPPORTED_TYPE", message: "Tillatte bildeformater: JPEG, PNG eller WebP." };
  }
  return null;
}

export function validateRoutineDocumentFile(file: { size: number; type: string; name: string }): {
  code: string;
  message: string;
} | null {
  if (!file.name?.trim()) {
    return { code: "MISSING_FILE", message: "Velg en fil." };
  }
  if (file.size <= 0) {
    return { code: "EMPTY_FILE", message: "Filen er tom." };
  }
  if (file.size > DOCUMENT_MAX_BYTES) {
    return { code: "FILE_TOO_LARGE", message: "Filen er for stor (maks 25 MB)." };
  }
  const mime = (file.type || "").trim() || "application/octet-stream";
  if (!IMAGE_MIME.has(mime) && !DOCUMENT_MIME.has(mime)) {
    return {
      code: "UNSUPPORTED_TYPE",
      message: "Tillatte formater: PDF, Word (.docx) eller bilde (JPEG, PNG, WebP).",
    };
  }
  return null;
}

export function routineMediaPublicUrl(fileKey: string): string {
  return `/api/files/${fileKey}`;
}
