"use client";

import { useState, useEffect } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  AccessDenied:
    "Innlogging avvist. E-postadressen kan allerede være tilknyttet en annen bedrift, eller bedriften har ikke aktiv SSO. Kontakt administratoren din.",
  OAuthAccountNotLinked:
    "Det finnes allerede en HMS Nova-bruker med denne e-postadressen. Logg inn med e-post og passord, eller kontakt post@hmsnova.no.",
  OAuthSignin: "Kunne ikke starte innlogging med Microsoft. Kontakt post@hmsnova.no.",
  OAuthCallback:
    "Microsoft avviste innloggingen. Som regel betyr det at IT-ansvarlig hos dere ikke har godkjent HMS Nova ennå — be dem godkjenne appen under Innstillinger → Office 365.",
  Configuration: "Microsoft-innlogging er ikke ferdig konfigurert. Kontakt post@hmsnova.no.",
};

export default function LoginPage() {
  const router = useRouter();
  const t = useTranslations();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [verified, setVerified] = useState(false);

  // Sjekk for status-meldinger fra URL (verifisering og feil fra NextAuth)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const isVerified = params.get("verified") === "true";
    const isActivated = params.get("activated") === "true";
    const errorCode = params.get("error");

    if (isVerified || isActivated) {
      setVerified(true);
    }

    if (errorCode) {
      setError(
        AUTH_ERROR_MESSAGES[errorCode] ??
          "Innloggingen feilet. Prøv igjen, eller kontakt post@hmsnova.no."
      );
    }

    if (isVerified || isActivated || errorCode) {
      window.history.replaceState({}, "", "/login");
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (result?.error) {
        setError(
          "Ugyldig e-post eller passord. Hvis du nettopp registrerte deg, aktiver kontoen via e-posten vi sendte."
        );
      } else {
        const response = await fetch("/api/auth/session");
        const session = await response.json();
        if (session?.user?.isSuperAdmin || session?.user?.isSupport) {
          router.push("/admin");
        } else if (session?.user?.hasExternalConsultantAccess || session?.user?.isApprovedConsultant) {
          router.push("/select-tenant");
        } else if (
          session?.user?.role === "ANSATT" &&
          !session.user.extraRoles?.includes("LEDER") &&
          !session.user.extraRoles?.includes("VARSLINGSANSVARLIG")
        ) {
          router.push("/ansatt");
        } else if (session?.user?.isTavleOnly) {
          router.push("/dashboard/hms-tavle");
        } else {
          router.push("/dashboard");
        }
        router.refresh();
      }
    } catch (error) {
      setError("Noe gikk galt. Prøv igjen.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-md px-4 py-16 lg:py-24">
      <h1 className="text-[40px] font-extrabold leading-none">Logg inn</h1>
      <p className="mt-3 leading-relaxed text-[#46534D]">Med e-post og passord for bedriften din.</p>
      <form onSubmit={handleSubmit} className="mt-8 space-y-4 rounded-3xl bg-white p-6 md:p-8">
        <div className="space-y-2">
          <Label htmlFor="email">{t("auth.email")}</Label>
          <Input
            id="email"
            type="email"
            placeholder="din@epost.no"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            disabled={loading}
            className="h-12 rounded-xl border-[#D5D4CC] bg-transparent text-base"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">{t("auth.password")}</Label>
          <Input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            disabled={loading}
            className="h-12 rounded-xl border-[#D5D4CC] bg-transparent text-base"
          />
        </div>
        {verified && (
          <p className="rounded-2xl bg-[#E7F6EF] p-3 text-sm text-[#0B6E4F]">
            Kontoen din er aktivert. Du kan logge inn.
          </p>
        )}
        {error && <p className="text-sm text-[#9B2C2C]">{error}</p>}
        <button
          type="submit"
          className="inline-flex h-12 w-full items-center rounded-full bg-[#0B6E4F] font-semibold text-white disabled:opacity-60"
          style={{ justifyContent: "center" }}
          disabled={loading}
        >
          {loading ? t("common.loading") : t("auth.login")}
        </button>

        {process.env.NEXT_PUBLIC_ENABLE_SSO === "true" && (
          <>
            <p className="text-sm text-[#46534D]">eller</p>
            <button
              type="button"
              className="inline-flex h-12 w-full items-center gap-2 rounded-full border border-[#D5D4CC] bg-transparent font-semibold text-[#0F1C17] disabled:opacity-60"
              style={{ justifyContent: "center" }}
              disabled={loading}
              onClick={() => signIn("azure-ad", { callbackUrl: "/select-tenant" })}
            >
              <svg className="h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 23 23" aria-hidden="true">
                <path fill="#f35325" d="M1 1h10v10H1z" />
                <path fill="#81bc06" d="M12 1h10v10H12z" />
                <path fill="#05a6f0" d="M1 12h10v10H1z" />
                <path fill="#ffba08" d="M12 12h10v10H12z" />
              </svg>
              Logg inn med Microsoft
            </button>
          </>
        )}

        <Link href="/forgot-password" className="inline-block text-sm font-semibold text-[#0B6E4F]">
          Glemt passord?
        </Link>
      </form>
    </div>
  );
}

