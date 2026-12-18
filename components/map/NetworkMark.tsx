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
