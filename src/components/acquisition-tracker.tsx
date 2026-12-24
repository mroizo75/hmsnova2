"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { isPublicMarketingPath } from "@/lib/acquisition/channels";

const sentKeys = new Set<string>();

function analyticsAllowed(): boolean {
  try {
    const raw = localStorage.getItem("cookie-consent");
    if (!raw) return false;
    const prefs = JSON.parse(raw) as { analytics?: boolean };
    return prefs.analytics === true;
  } catch {
    return false;
  }
}

export function AcquisitionTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = searchParams.toString();
  const lastKey = useRef<string>("");
  const [consentTick, setConsentTick] = useState(0);

  useEffect(() => {
    if (!pathname || !isPublicMarketingPath(pathname)) return;

    const key = `${pathname}?${query}:${consentTick}`;
    if (lastKey.current === key || sentKeys.has(key)) return;
    lastKey.current = key;
    sentKeys.add(key);

    try {
      const previous = sessionStorage.getItem("hms_acq_last");
      if (previous) {
        const parsed = JSON.parse(previous) as { key?: string; at?: number };
        if (parsed.key === key && parsed.at && Date.now() - parsed.at < 2000) return;
      }
      sessionStorage.setItem("hms_acq_last", JSON.stringify({ key, at: Date.now() }));
    } catch {
      // sessionStorage kan være blokkert
    }

    const payload = {
      path: pathname,
      query,
      referrer: document.referrer || null,
      title: document.title || null,
      analyticsConsent: analyticsAllowed(),
    };

    void fetch("/api/acquisition/collect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      keepalive: true,
      credentials: "same-origin",
    }).catch(() => undefined);
  }, [pathname, query, consentTick]);

  useEffect(() => {
    const onConsent = () => {
      lastKey.current = "";
      setConsentTick((value) => value + 1);
    };
    window.addEventListener("cookie-consent-changed", onConsent);
    return () => window.removeEventListener("cookie-consent-changed", onConsent);
  }, []);

  return null;
}
