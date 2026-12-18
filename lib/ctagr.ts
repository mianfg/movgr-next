import { HorarioCtagr, LlegadasCtagr, ParadaCtagr } from "@/interfaces/ctagr";
import { LineaBusDetail } from "@/interfaces/map";

const API = process.env.NEXT_PUBLIC_API_URL;

async function getJson<T>(path: string): Promise<T | null> {
  const response = await fetch(`${API}${path}`);
  return response.ok ? response.json() : null;
}

export async function getParadasCtagr(): Promise<ParadaCtagr[]> {
  return (await getJson<ParadaCtagr[]>("/ctagr/paradas")) ?? [];
}

export function getLlegadasCtagr(id: string): Promise<LlegadasCtagr | null> {
  return getJson<LlegadasCtagr>(`/ctagr/llegadas/${encodeURIComponent(id)}`);
}

export function getHorarioCtagr(id: string): Promise<HorarioCtagr | null> {
  return getJson<HorarioCtagr>(`/ctagr/horario/${encodeURIComponent(id)}`);
}

export function getLineaCtagrDetail(id: string): Promise<LineaBusDetail | null> {
  return getJson<LineaBusDetail>(`/ctagr/lineas/${encodeURIComponent(id)}`);
}
