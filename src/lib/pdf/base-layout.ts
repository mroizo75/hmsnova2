import { pdfLabels } from "@/lib/pdf/labels";

/** Bump når basemalens layout endres. Lagres i HTML-meta på hver PDF. */
export const PDF_BASE_TEMPLATE_VERSION = "1";

/**
 * Innholdet stopper her. Bunnteksten tegnes inni den nederste margen,
 * helt nede på arket, og kan derfor ikke skyve seg opp i teksten.
 * Selve linjen ligger nederst i margen. 14 mm holder siste tekstlinje klar av den.
 */
export const PDF_PAGE_MARGIN = {
  top: "12mm",
  right: "14mm",
  bottom: "14mm",
  left: "14mm",
} as const;

export type PdfFooterInput = {
  companyName: string;
  documentId?: string | null;
  footerText?: string | null;
};

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/**
 * Chromium tegner dette i bunnmargen på hver side.
 * html/body må ha høyde 100 %, ellers blir linjen liggende øverst i margen.
 */
export function buildFooterTemplate(input: PdfFooterInput): string {
  const company = escapeHtml(input.companyName.trim() || "HMS Nova");
  const documentId = input.documentId?.trim();
  const left = documentId ? `${company} · ${escapeHtml(documentId)}` : company;
  const note = escapeHtml(input.footerText?.trim() || pdfLabels.uncontrolledCopy);

  return `<style>
    html, body { margin: 0; padding: 0; height: 100%; }
  </style>
  <div style="box-sizing:border-box;width:100%;height:100%;font-size:8px;font-family:Arial,Helvetica,sans-serif;color:#64748b;display:flex;align-items:flex-end;padding:0 14mm 3mm;">
    <div style="width:100%;border-top:0.5px solid #e2e8f0;padding-top:2px;">
      <table style="width:100%;border-collapse:collapse;font-size:8px;color:#64748b;">
        <tr>
          <td style="width:38%;text-align:left;vertical-align:bottom;">${left}</td>
          <td style="width:34%;text-align:center;vertical-align:bottom;">${note}</td>
          <td style="width:28%;text-align:right;vertical-align:bottom;">${pdfLabels.page} <span class="pageNumber"></span> ${pdfLabels.of} <span class="totalPages"></span></td>
        </tr>
      </table>
    </div>
  </div>`;
}
