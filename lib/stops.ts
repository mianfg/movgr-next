import { ParadaBus } from "@/interfaces/bus";
import { ParadaCtagr } from "@/interfaces/ctagr";
import { ParadaMetro } from "@/interfaces/metro";

export type StopType = "bus" | "metro" | "ctagr";

export type SelectedStop =
  | { type: "bus"; parada: ParadaBus }
  | { type: "metro"; parada: ParadaMetro }
  | { type: "ctagr"; parada: ParadaCtagr };

/** Which bus networks are shown: the city buses, the Consorcio buses, or both. */
export type Networks = "both" | "urban" | "consorcio";

/** What is stored for favourites and recents: enough to draw a row without waiting for the network. */
export type StopRef = { type: StopType; id: string; nombre: string; detalle?: string };

export type StopItem = {
  type: StopType;
  id: string;
  nombre: string;
  detalle: string;
  lat?: number;
  lon?: number;
  lineas: string[];
  search: string;
  stop: SelectedStop;
};

export function stopKey(type: StopType, id: string | number): string {
  return `${type}:${id}`;
}

export function selectedKey(stop: SelectedStop): string {
  return stopKey(stop.type, stop.parada.id);
}

export function networkAllows(networks: Networks, type: StopType, metroVisible = true): boolean {
  if (type === "metro") return metroVisible;
  if (type === "bus") return networks !== "consorcio";
  return networks !== "urban";
}

export function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

export function buildIndex(bus: ParadaBus[], metro: ParadaMetro[], ctagr: ParadaCtagr[]): StopItem[] {
  const items: StopItem[] = [];
  for (const parada of bus) {
    items.push({
      type: "bus",
      id: String(parada.id),
      nombre: parada.nombre,
      detalle: `Parada ${parada.id}`,
      lat: parada.lat,
      lon: parada.lon,
      lineas: parada.lineas ?? [],
      search: normalize(`${parada.nombre} ${parada.id}`),
      stop: { type: "bus", parada },
    });
  }
  for (const parada of metro) {
    items.push({
      type: "metro",
      id: parada.id,
      nombre: parada.nombre,
      detalle: "Metro",
      lat: parada.lat,
      lon: parada.lon,
      lineas: [],
      search: normalize(`${parada.nombre} metro`),
      stop: { type: "metro", parada },
    });
  }
  for (const parada of ctagr) {
    items.push({
      type: "ctagr",
      id: parada.id,
      nombre: parada.nombre,
      detalle: `Consorcio · ${parada.id}${parada.municipio ? ` · ${parada.municipio}` : ""}`,
      lat: parada.lat,
      lon: parada.lon,
      lineas: parada.lineas ?? [],
      search: normalize(`${parada.nombre} ${parada.id} ${parada.municipio ?? ""} ${parada.nucleo ?? ""} consorcio`),
      stop: { type: "ctagr", parada },
    });
  }
  return items;
}

/** Ranks stops for a typed query: exact number first, then names that start with it, then the rest. */
export function searchStops(
  index: StopItem[],
  query: string,
  networks: Networks,
  metroVisible: boolean,
  limit = 40
): StopItem[] {
  const q = normalize(query);
  if (!q) return [];
  const tokens = q.split(/\s+/).filter(Boolean);
  const scored: { item: StopItem; score: number }[] = [];
  for (const item of index) {
    if (!networkAllows(networks, item.type, metroVisible)) continue;
    let score = -1;
    if (item.id.toLowerCase() === q) score = 100;
    else if (/^\d+$/.test(q) && item.id.startsWith(q)) score = 80;
    else if (item.search.startsWith(q)) score = 70;
    else if (tokens.every((t) => item.search.includes(t))) score = 50;
    else if (item.lineas.some((l) => normalize(l) === q || normalize(l).replace(/^0+/, "") === q)) score = 30;
    if (score < 0) continue;
    scored.push({ item, score });
  }
  scored.sort((a, b) => b.score - a.score || a.item.nombre.localeCompare(b.item.nombre));
  return scored.slice(0, limit).map((s) => s.item);
}

export function distanceMeters(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const R = 6371000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function nearestStops(
  index: StopItem[],
  position: { lat: number; lon: number },
  networks: Networks,
  metroVisible: boolean,
  limit = 6
): { item: StopItem; meters: number }[] {
  const out: { item: StopItem; meters: number }[] = [];
  for (const item of index) {
    if (item.lat == null || item.lon == null || !networkAllows(networks, item.type, metroVisible)) continue;
    out.push({ item, meters: distanceMeters(position, { lat: item.lat, lon: item.lon }) });
  }
  out.sort((a, b) => a.meters - b.meters);
  return out.slice(0, limit);
}

export function formatDistance(meters: number): string {
  return meters < 1000 ? `${Math.round(meters / 10) * 10} m` : `${(meters / 1000).toFixed(1)} km`;
}
