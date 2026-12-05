import { z } from "zod";

export const MILJOFYRTARN_INBOX = "post@hmsnova.no";
export const MILJOFYRTARN_TAG = "Miljøfyrtårn";

export const MILJOFYRTARN_ROLES = ["BEDRIFT", "KONSULENT"] as const;

export type MiljofyrtarnRole = (typeof MILJOFYRTARN_ROLES)[number];

export const MILJOFYRTARN_ROLE_LABELS: Record<MiljofyrtarnRole, string> = {
  BEDRIFT: "Bedrift som vil bli Miljøfyrtårn",
  KONSULENT: "Konsulent",
};

export const miljofyrtarnLeadSchema = z.object({
  name: z.string().trim().min(2, "Skriv navnet ditt").max(100),
  company: z.string().trim().min(2, "Skriv bedriftsnavn").max(150),
  orgNumber: z
    .string()
    .trim()
    .transform((value) => value.replace(/\s/g, ""))
    .refine((value) => value === "" || /^\d{9}$/.test(value), {
      message: "Organisasjonsnummeret skal ha 9 siffer",
    }),
  email: z.string().trim().email("Skriv en gyldig e-post").max(200),
  phone: z.string().trim().min(8, "Skriv et telefonnummer").max(20),
  role: z.enum(MILJOFYRTARN_ROLES),
  message: z.string().trim().max(2000).optional().default(""),
  consent: z.boolean().refine((value) => value === true, {
    message: "Bekreft at vi kan kontakte deg",
  }),
  companyWebsite: z.string().max(200).optional().default(""),
});

export type MiljofyrtarnLeadInput = z.infer<typeof miljofyrtarnLeadSchema>;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildMiljofyrtarnLeadEmail(input: MiljofyrtarnLeadInput): {
  to: string;
  subject: string;
  html: string;
  replyTo: string;
} {
  const role = MILJOFYRTARN_ROLE_LABELS[input.role];
  const org = input.orgNumber ? escapeHtml(input.orgNumber) : "Ikke oppgitt";
  const message = input.message.trim()
    ? escapeHtml(input.message).replace(/\n/g, "<br />")
    : "Ingen melding";

  return {
    to: MILJOFYRTARN_INBOX,
    replyTo: input.email,
    subject: `[${MILJOFYRTARN_TAG}] ${role} – ${input.company}`,
    html: `
      <h2>Merking: ${MILJOFYRTARN_TAG}</h2>
      <p>Ny forespørsel fra siden /miljofyrtarn. En konsulent skal ta kontakt.</p>
      <table>
        <tr><td><strong>Rolle</strong></td><td>${escapeHtml(role)}</td></tr>
        <tr><td><strong>Navn</strong></td><td>${escapeHtml(input.name)}</td></tr>
        <tr><td><strong>Bedrift</strong></td><td>${escapeHtml(input.company)}</td></tr>
        <tr><td><strong>Org.nr.</strong></td><td>${org}</td></tr>
        <tr><td><strong>E-post</strong></td><td>${escapeHtml(input.email)}</td></tr>
        <tr><td><strong>Telefon</strong></td><td>${escapeHtml(input.phone)}</td></tr>
      </table>
      <p><strong>Melding</strong></p>
      <p>${message}</p>
    `,
  };
}
