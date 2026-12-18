import { redirect } from "next/navigation";

// Old permalinks keep working: /metro?id=4&sentido=Armilla opens the station on the map.
export default async function MetroPage({ searchParams }: { searchParams: Promise<{ id?: string | string[] }> }) {
  const raw = (await searchParams).id;
  const id = Array.isArray(raw) ? raw[0] : raw;
  redirect(id ? `/map?mode=metro&id=${encodeURIComponent(id)}` : "/map");
}
