import { prisma } from "@/lib/db";
import { distributableDocumentsWhere } from "@/lib/document-module-scope";
import { documentNumberPrefix, nextDocumentNumber } from "@/lib/document-number";

/** Gir eksisterende dokumenter uten nummer et stabilt nummer, eldst først. */
export async function assignMissingDocumentNumbers(tenantId: string) {
  const missing = await prisma.document.findMany({
    where: { tenantId, documentNumber: null, ...distributableDocumentsWhere },
    orderBy: { createdAt: "asc" },
    select: { id: true, kind: true },
  });
  if (missing.length === 0) return;

  const existing = await prisma.document.findMany({
    where: { tenantId, documentNumber: { not: null } },
    select: { documentNumber: true },
  });
  const used = existing.flatMap((row) => (row.documentNumber ? [row.documentNumber] : []));

  for (const document of missing) {
    const number = nextDocumentNumber(used, documentNumberPrefix(document.kind));
    used.push(number);
    await prisma.document.update({
      where: { id: document.id },
      data: { documentNumber: number },
    });
  }
}
