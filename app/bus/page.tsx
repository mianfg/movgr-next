import { redirect } from "next/navigation";

// Old permalinks keep working: /bus?id=300 opens the same stop on the map.
export default async function BusPage({ searchParams }: { searchParams: Promise<{ id?: string | string[] }> }) {
  const raw = (await searchParams).id;
  const id = Array.isArray(raw) ? raw[0] : raw;
  redirect(id ? `/map?mode=bus&id=${encodeURIComponent(id)}` : "/map");
}
