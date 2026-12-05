"use client";

import { useEffect } from "react";
import { useSession } from "next-auth/react";

const PING_THROTTLE_MS = 60_000;

async function pingPresence() {
  try {
    await fetch("/api/presence", { method: "POST", credentials: "include" });
  } catch {
    // Nettverksfeil skal ikke påvirke appen
  }
}

/**
 * Aktiv betyr at noen bruker maskinen. En åpen fane, fokus eller økt-sjekk
 * skal ikke holde brukeren inne som aktiv.
 */
export function PresenceBeacon() {
  const { status } = useSession();

  useEffect(() => {
    if (status !== "authenticated") return;

    let lastPing = 0;
    const onUse = () => {
      if (document.visibilityState === "hidden") return;
      const now = Date.now();
      if (now - lastPing < PING_THROTTLE_MS) return;
      lastPing = now;
      void pingPresence();
    };

    const events = ["pointerdown", "keydown", "touchstart"] as const;
    for (const eventName of events) {
      window.addEventListener(eventName, onUse, { passive: true });
    }

    return () => {
      for (const eventName of events) {
        window.removeEventListener(eventName, onUse);
      }
    };
  }, [status]);

  return null;
}
