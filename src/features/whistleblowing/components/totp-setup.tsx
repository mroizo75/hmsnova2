"use client";

import { useEffect, useState } from "react";
import { getTotpStatus, startTotpEnrollment, confirmTotpEnrollment, verifyWhistleblowStepUp } from "@/server/actions/totp.actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

function visibleActionError(error: unknown, fallback: string): string {
  if (!(error instanceof Error)) return fallback;
  if (/Minified React error|Server Components render/i.test(error.message)) {
    return fallback;
  }
  return error.message;
}

function TotpQrCode({ url }: { url: string }) {
  const [src, setSrc] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setSrc("");
    setFailed(false);
    import("qrcode")
      .then((QRCode) =>
        QRCode.toDataURL(url, {
          width: 220,
          margin: 2,
          errorCorrectionLevel: "M",
          color: { dark: "#0f172a", light: "#ffffff" },
        }),
      )
      .then((data: string) => {
        if (!cancelled) setSrc(data);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [url]);

  if (failed) {
    return (
      <p className="text-sm text-muted-foreground">
        Kunne ikke lage QR-kode. Bruk nøkkelen under i stedet.
      </p>
    );
  }

  if (!src) {
    return <div className="h-[220px] w-[220px] rounded-md border bg-white" />;
  }

  return (
    <img
      src={src}
      alt="QR-kode for authenticator-app"
      width={220}
      height={220}
      className="rounded-md border bg-white"
    />
  );
}

export function TotpSetup({ onVerified }: { onVerified?: () => void }) {
  const [status, setStatus] = useState<{ enabled: boolean; email: string } | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [otpauthUrl, setOtpauthUrl] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getTotpStatus()
      .then((result) => {
        if (result.success === false) {
          setStatus({ enabled: false, email: "" });
          setError(result.error);
          return;
        }
        setStatus({ enabled: result.enabled, email: result.email });
      })
      .catch((err: unknown) => {
        setStatus({ enabled: false, email: "" });
        setError(visibleActionError(err, "Kunne ikke hente totrinnsstatus"));
      });
  }, []);

  const enroll = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await startTotpEnrollment();
      if (result.success === false) {
        setError(result.error);
        return;
      }
      setSecret(result.secret);
      setOtpauthUrl(result.otpauthUrl);
    } catch (err) {
      setError(visibleActionError(err, "Kunne ikke starte påmelding"));
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = status?.enabled
        ? await verifyWhistleblowStepUp(code)
        : await confirmTotpEnrollment(code);
      if (result.success === false) {
        setError(result.error);
        return;
      }
      onVerified?.();
    } catch (err) {
      setError(visibleActionError(err, "Ugyldig kode"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="mx-auto max-w-lg">
      <CardHeader>
        <CardTitle>{status?.enabled ? "Bekreft med authenticator-app" : "Aktiver totrinn"}</CardTitle>
        <CardDescription>
          {status?.enabled
            ? "Skriv inn den 6-sifrede koden fra authenticator-appen."
            : "Bruk authenticator-appen på telefonen. Skann QR-koden, og skriv deretter inn koden appen viser."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!status?.enabled && !secret && (
          <Button onClick={enroll} disabled={busy}>
            Start oppsett
          </Button>
        )}
        {!status?.enabled && secret && otpauthUrl && (
          <div className="space-y-3">
            <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
              <li>Åpne authenticator-appen på telefonen.</li>
              <li>Skann QR-koden.</li>
              <li>Skriv inn den 6-sifrede koden fra appen.</li>
            </ol>
            <TotpQrCode url={otpauthUrl} />
            <details className="text-sm">
              <summary className="cursor-pointer text-muted-foreground">Kan du ikke skanne?</summary>
              <div className="mt-2 space-y-2 rounded-md border bg-muted/40 p-3">
                <p className="font-medium">Skriv inn nøkkelen manuelt</p>
                <p className="break-all font-mono text-xs">{secret}</p>
                <a href={otpauthUrl} className="text-xs underline">
                  Åpne i authenticator
                </a>
              </div>
            </details>
          </div>
        )}
        {(status?.enabled || secret) && (
          <div className="space-y-2">
            <Label htmlFor="totp">6-sifret kode</Label>
            <Input
              id="totp"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              maxLength={6}
            />
            <Button onClick={confirm} disabled={busy || code.length !== 6}>
              Bekreft
            </Button>
          </div>
        )}
        {error && <p className="text-sm text-destructive">{error}</p>}
      </CardContent>
    </Card>
  );
}
