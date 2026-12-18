type CtagrBadgeProps = {
  id: string;
  size?: "sm" | "md";
};

/** "0245" -> "245", "0117M" -> "117M". */
export function displayCode(id: string): string {
  return id.replace(/^0+(?=\d)/, "");
}

/** Consorcio lines are a rounded square (urban ones are circles), so shape tells the networks apart. */
export function CtagrBadge({ id, size = "md" }: CtagrBadgeProps) {
  const code = displayCode(id);
  const box = size === "sm" ? "h-6 min-w-6 px-1 text-[10px]" : "h-8 min-w-8 px-1.5 text-xs";
  return (
    <div
      className={`${box} flex flex-shrink-0 items-center justify-center rounded-lg bg-[#15803d] font-bold text-white`}
      aria-label={`Línea ${code}`}
    >
      {code}
    </div>
  );
}
