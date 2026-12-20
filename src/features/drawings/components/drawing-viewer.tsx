"use client";

import { useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { pointFromClientRect, type NormalizedPoint } from "@/features/drawings/lib/drawing-coordinates";
import {
  pinStatusClass,
  pinStatusLabel,
  type DrawingPinVisualStatus,
} from "@/features/drawings/lib/drawing-pin-status";

export interface DrawingViewerPin {
  id: string;
  pageNumber: number;
  x: number;
  y: number;
  status: DrawingPinVisualStatus;
  label: string;
  href?: string | null;
}

interface DrawingViewerProps {
  previewUrls: string[];
  pins?: DrawingViewerPin[];
  pageNumber?: number;
  selectedPin?: NormalizedPoint | null;
  interactive?: boolean;
  onPageChange?: (pageNumber: number) => void;
  onPick?: (point: NormalizedPoint, pageNumber: number) => void;
  onPinClick?: (pin: DrawingViewerPin) => void;
}

export function DrawingViewer({
  previewUrls,
  pins = [],
  pageNumber = 1,
  selectedPin = null,
  interactive = false,
  onPageChange,
  onPick,
  onPinClick,
}: DrawingViewerProps) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const pageIndex = Math.min(Math.max(pageNumber, 1), Math.max(previewUrls.length, 1)) - 1;
  const previewUrl = previewUrls[pageIndex] ?? previewUrls[0] ?? null;
  const pagePins = useMemo(
    () => pins.filter((pin) => pin.pageNumber === pageIndex + 1),
    [pins, pageIndex],
  );

  function handleClick(event: React.MouseEvent<HTMLDivElement>) {
    if (!interactive || !onPick || !frameRef.current) return;
    const rect = frameRef.current.getBoundingClientRect();
    onPick(pointFromClientRect(event.clientX, event.clientY, rect), pageIndex + 1);
  }

  if (!previewUrl) {
    return (
      <div className="rounded-2xl border bg-muted/40 p-6 text-sm text-muted-foreground">
        Tegningen har ingen visningsbilde ennå. Originalfilen er lagret.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" className="bg-transparent" onClick={() => setZoom((value) => Math.max(1, value - 0.25))}>
          Zoom ut
        </Button>
        <Button type="button" variant="outline" size="sm" className="bg-transparent" onClick={() => setZoom((value) => Math.min(3, value + 0.25))}>
          Zoom inn
        </Button>
        {previewUrls.length > 1 && (
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="bg-transparent"
              disabled={pageIndex === 0}
              onClick={() => onPageChange?.(pageIndex)}
            >
              Forrige side
            </Button>
            <span className="text-sm text-muted-foreground">
              Side {pageIndex + 1} av {previewUrls.length}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="bg-transparent"
              disabled={pageIndex >= previewUrls.length - 1}
              onClick={() => onPageChange?.(pageIndex + 2)}
            >
              Neste side
            </Button>
          </>
        )}
      </div>

      <div className="overflow-auto rounded-2xl border bg-muted/20">
        <div
          ref={frameRef}
          className={`relative mx-auto origin-top ${interactive ? "cursor-crosshair" : ""}`}
          style={{ width: `${zoom * 100}%` }}
          onClick={handleClick}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previewUrl} alt="Tegning" className="block h-auto w-full select-none" draggable={false} />
          {pagePins.map((pin) => (
            <button
              key={pin.id}
              type="button"
              title={`${pin.label} · ${pinStatusLabel(pin.status)}`}
              className={`absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white text-[10px] font-semibold shadow ${pinStatusClass(pin.status)}`}
              style={{ left: `${pin.x * 100}%`, top: `${pin.y * 100}%` }}
              onClick={(event) => {
                event.stopPropagation();
                onPinClick?.(pin);
                if (pin.href) window.location.href = pin.href;
              }}
            >
              {pin.status === "CLOSED" ? "✓" : pin.status === "RISK" ? "R" : "!"}
            </button>
          ))}
          {selectedPin && (
            <span
              className="absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-amber-500 shadow"
              style={{ left: `${selectedPin.x * 100}%`, top: `${selectedPin.y * 100}%` }}
            />
          )}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Rød = åpent avvik. Oransje = under behandling. Grønn = lukket. Blå = risiko. Merking lagres uavhengig av zoom.
      </p>
    </div>
  );
}
