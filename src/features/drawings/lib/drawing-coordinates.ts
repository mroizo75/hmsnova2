export interface NormalizedPoint {
  x: number;
  y: number;
}

export function clampNormalized(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function normalizePoint(x: number, y: number): NormalizedPoint {
  return { x: clampNormalized(x), y: clampNormalized(y) };
}

/** Gjør skjermpunkt om til 0–1, uavhengig av visningsstørrelse. */
export function pointFromClientRect(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
): NormalizedPoint {
  if (rect.width <= 0 || rect.height <= 0) {
    return { x: 0, y: 0 };
  }
  return normalizePoint((clientX - rect.left) / rect.width, (clientY - rect.top) / rect.height);
}

export function isNormalizedPoint(value: unknown): value is NormalizedPoint {
  if (!value || typeof value !== "object") return false;
  const point = value as { x?: unknown; y?: unknown };
  return (
    typeof point.x === "number" &&
    typeof point.y === "number" &&
    Number.isFinite(point.x) &&
    Number.isFinite(point.y) &&
    point.x >= 0 &&
    point.x <= 1 &&
    point.y >= 0 &&
    point.y <= 1
  );
}

export function readPreviewKeys(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.length > 0);
}
