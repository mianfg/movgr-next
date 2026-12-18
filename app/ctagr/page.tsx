import { redirect } from "next/navigation";

// Permalinks shared by the iOS app point at /ctagr?id=<parada>; the map shows Consorcio stops.
export default async function CtagrPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const raw = (await searchParams).id;
  const id = Array.isArray(raw) ? raw[0] : raw;
  redirect(id ? `/map?mode=ctagr&id=${encodeURIComponent(id)}` : "/map");
}
