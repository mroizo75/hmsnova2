export async function drivingDistanceKm(
  from: { lat: number; lon: number },
  to: { lat: number; lon: number }
): Promise<number | null> {
  const route = await drivingRoute(from, to);
  return route?.km ?? null;
}

export type RoutePoint = { lat: number; lon: number };

/** Tom parameter er ingen stopp. Et tomt tall er ikke koordinaten 0. */
export function parseViaParam(value: string | null): RoutePoint[] {
  const raw = value?.trim() ?? "";
  if (!raw) return [];
  const points: RoutePoint[] = [];
  for (const pair of raw.split("|")) {
    const [latText, lonText] = pair.split(",");
    if (!latText?.trim() || !lonText?.trim()) continue;
    const lat = Number(latText);
    const lon = Number(lonText);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;
    points.push({ lat, lon });
  }
  return points;
}

/** Fra, stopp underveis og til. Tur/retur legger samme vei tilbake. */
export function routeCoordinates(
  from: RoutePoint,
  to: RoutePoint,
  via: RoutePoint[] = [],
  roundTrip = false
): string {
  const points = [from, ...via, to];
  if (roundTrip) points.push(...[...via].reverse(), from);
  return points.map((point) => `${point.lon},${point.lat}`).join(";");
}

export async function drivingRoute(
  from: RoutePoint,
  to: RoutePoint,
  via: RoutePoint[] = [],
  roundTrip = false
): Promise<{ km: number; points: RoutePoint[] } | null> {
  const url = `https://router.project-osrm.org/route/v1/driving/${routeCoordinates(from, to, via, roundTrip)}?overview=simplified&geometries=geojson`;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    routes?: Array<{ distance?: number; geometry?: { coordinates?: Array<[number, number]> } }>;
  };
  const meters = data.routes?.[0]?.distance;
  if (typeof meters !== "number" || !Number.isFinite(meters) || meters <= 0) return null;
  const coordinates = data.routes?.[0]?.geometry?.coordinates ?? [];
  const points = coordinates
    .map(([lon, lat]) => ({ lat, lon }))
    .filter((point) => Number.isFinite(point.lat) && Number.isFinite(point.lon));
  return {
    km: Math.max(1, Math.round(meters / 1000)),
    points: points.length >= 2 ? points : [from, to],
  };
}
