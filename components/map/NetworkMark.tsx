import { BusFrontIcon, TramFrontIcon } from "lucide-react";

import { StopType } from "@/lib/stops";

export const METRO_COLOR = "#e11d48";
export const CTAGR_COLOR = "#15803d";

const SIZES = { sm: "h-5 w-5", md: "h-6 w-6" } as const;
const ICONS = { sm: "h-3 w-3", md: "h-3.5 w-3.5" } as const;

/** Shape and colour tell the networks apart: urban = slate circle, metro = red circle, Consorcio = green square. */
export function NetworkMark({ type, size = "md" }: { type: StopType; size?: "sm" | "md" }) {
  const Icon = type === "metro" ? TramFrontIcon : BusFrontIcon;
  const shape = type === "ctagr" ? "rounded-md" : "rounded-full";
  const color = type === "bus" ? "bg-slate-700" : type === "metro" ? "bg-[#e11d48]" : "bg-[#15803d]";
  return (
    <span className={`flex flex-shrink-0 items-center justify-center ${SIZES[size]} ${shape} ${color}`}>
      <Icon className={`${ICONS[size]} text-white`} />
    </span>
  );
}

/** The stop number in a capsule, as in the iOS app: grey for urban stops, green with a border for the Consorcio. */
export function StopPill({ type, code }: { type: StopType; code: string }) {
  if (type === "metro") return null;
  return (
    <span
      className={`inline-flex flex-shrink-0 items-center rounded-full px-[7px] py-[3px] text-xs font-bold tabular-nums leading-none ${
        type === "ctagr"
          ? "border border-[#15803d]/85 bg-[#15803d]/15 text-[#15803d] dark:text-green-400"
          : "bg-secondary text-foreground"
      }`}
      aria-label={`Parada ${code}`}
    >
      {code}
    </span>
  );
}

/** Small bus or tram glyph that precedes a stop name; green for the Consorcio. */
export function StopGlyph({ type }: { type: StopType }) {
  const Icon = type === "metro" ? TramFrontIcon : BusFrontIcon;
  return <Icon className={`h-4 w-4 flex-shrink-0 ${type === "ctagr" ? "text-[#15803d] dark:text-green-400" : ""}`} />;
}
