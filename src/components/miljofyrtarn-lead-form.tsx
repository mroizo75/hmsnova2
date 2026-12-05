"use client";

import { useState } from "react";

import { MILJOFYRTARN_ROLE_LABELS, MILJOFYRTARN_ROLES } from "@/lib/miljofyrtarn-lead";

const fieldClass =
  "h-12 w-full rounded-xl border border-[#E2E1DA] bg-white px-3 text-base text-[#0F1C17] outline-none focus:border-[#0B6E4F]";

type FormState = {
  name: string;
  company: string;
  orgNumber: string;
  email: string;
  phone: string;
  role: (typeof MILJOFYRTARN_ROLES)[number];
  message: string;
  consent: boolean;
  companyWebsite: string;
};

const EMPTY: FormState = {
  name: "",
  company: "",
  orgNumber: "",
  email: "",
  phone: "",
  role: "BEDRIFT",
  message: "",
  consent: false,
  companyWebsite: "",
};

export function MiljofyrtarnLeadForm() {
  const [form, setForm] = useState<FormState>(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);

    try {
      const response = await fetch("/api/miljofyrtarn/foresporsel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const payload = (await response.json()) as { message?: string };
      if (!response.ok) {
        setError(payload.message ?? "Forespørselen ble ikke sendt.");
        return;
      }
      setSent(true);
    } catch {
      setError("Forespørselen ble ikke sendt. Prøv igjen.");
    } finally {
      setPending(false);
    }
  }

  if (sent) {
    return (
      <div className="rounded-3xl border border-[#E2E1DA] bg-white p-6 sm:p-8" role="status">
        <h2 className="font-[family-name:var(--font-display)] text-2xl font-extrabold tracking-tight text-[#0F1C17]">
          Forespørselen er sendt
        </h2>
        <p className="mt-3 text-[#46534D]">
          Den er merket Miljøfyrtårn og ligger hos post@hmsnova.no. En konsulent tar kontakt på e-posten eller telefonnummeret du oppga.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-3xl border border-[#E2E1DA] bg-white p-6 sm:p-8" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-[#0F1C17]">
          Navn
          <input
            className={`${fieldClass} mt-1.5`}
            name="name"
            autoComplete="name"
            required
            value={form.name}
            onChange={(event) => update("name", event.target.value)}
          />
        </label>
        <label className="block text-sm font-medium text-[#0F1C17]">
          Bedrift
          <input
            className={`${fieldClass} mt-1.5`}
            name="company"
            autoComplete="organization"
            required
            value={form.company}
            onChange={(event) => update("company", event.target.value)}
          />
        </label>
        <label className="block text-sm font-medium text-[#0F1C17]">
          Organisasjonsnummer
          <input
            className={`${fieldClass} mt-1.5`}
            name="orgNumber"
            inputMode="numeric"
            autoComplete="off"
            value={form.orgNumber}
            onChange={(event) => update("orgNumber", event.target.value)}
          />
        </label>
        <label className="block text-sm font-medium text-[#0F1C17]">
          Jeg er
          <select
            className={`${fieldClass} mt-1.5`}
            name="role"
            value={form.role}
            onChange={(event) => update("role", event.target.value as FormState["role"])}
          >
            {MILJOFYRTARN_ROLES.map((role) => (
              <option key={role} value={role}>
                {MILJOFYRTARN_ROLE_LABELS[role]}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-medium text-[#0F1C17]">
          E-post
          <input
            className={`${fieldClass} mt-1.5`}
            type="email"
            name="email"
            autoComplete="email"
            required
            value={form.email}
            onChange={(event) => update("email", event.target.value)}
          />
        </label>
        <label className="block text-sm font-medium text-[#0F1C17]">
          Telefon
          <input
            className={`${fieldClass} mt-1.5`}
            type="tel"
            name="phone"
            autoComplete="tel"
            required
            value={form.phone}
            onChange={(event) => update("phone", event.target.value)}
          />
        </label>
      </div>

      <label className="mt-4 block text-sm font-medium text-[#0F1C17]">
        Hva vil dere ha hjelp til?
        <textarea
          className="mt-1.5 min-h-28 w-full rounded-xl border border-[#E2E1DA] bg-white px-3 py-3 text-base text-[#0F1C17] outline-none focus:border-[#0B6E4F]"
          name="message"
          value={form.message}
          onChange={(event) => update("message", event.target.value)}
        />
      </label>

      <div className="absolute -left-[9999px] h-0 overflow-hidden" aria-hidden="true">
        <label htmlFor="companyWebsite">Nettsted</label>
        <input
          id="companyWebsite"
          name="companyWebsite"
          tabIndex={-1}
          autoComplete="off"
          value={form.companyWebsite}
          onChange={(event) => update("companyWebsite", event.target.value)}
        />
      </div>

      <label className="mt-4 flex items-start gap-3 text-sm text-[#46534D]">
        <input
          type="checkbox"
          className="mt-1 h-4 w-4 accent-[#0B6E4F]"
          checked={form.consent}
          onChange={(event) => update("consent", event.target.checked)}
          required
        />
        <span>
          Jeg vil bli kontaktet om Miljøfyrtårn. Opplysningene brukes bare til denne henvendelsen, jf. GDPR artikkel 6 nr. 1 bokstav b.
        </span>
      </label>

      {error ? (
        <p className="mt-4 text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="mt-6 h-12 rounded-full bg-[#0B6E4F] px-6 text-sm font-semibold text-white hover:bg-[#095c42] disabled:opacity-60"
      >
        {pending ? "Sender…" : "Be konsulenten ta kontakt"}
      </button>
    </form>
  );
}
