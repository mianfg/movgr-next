"use client";

import {
  ChevronDownIcon,
  CrosshairIcon,
  InfoIcon,
  Loader2Icon,
  SearchIcon,
  SlidersHorizontalIcon,
  StarIcon,
  XIcon,
} from "lucide-react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { useEffect, useMemo, useRef, useState } from "react";

import { About } from "@/components/common/About";
import { DireccionMetro, LlegadasMetro } from "@/interfaces/metro";
import { getLlegadasMetro } from "@/lib/metro";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Networks,
  StopItem,
  StopRef,
  formatDistance,
  nearestStops,
  searchStops,
  stopKey,
} from "@/lib/stops";

import { NetworkMark } from "./NetworkMark";

type SearchPanelProps = {
  index: StopItem[];
  loading: boolean;
  networks: Networks;
  metroVisible: boolean;
  lines: boolean;
  onNetworks: (value: Networks) => void;
  onMetro: (value: boolean) => void;
  onLines: (value: boolean) => void;
  favorites: StopRef[];
  recents: StopRef[];
  onClearRecents: () => void;
  position: { lat: number; lon: number } | null;
  onLocate: () => void;
  onPick: (item: StopItem) => void;
  onPickRef: (ref: StopRef) => void;
  metroStops: unknown[];
};

function Row({
  type,
  title,
  detail,
  trailing,
  onClick,
}: {
  type: StopItem["type"];
  title: string;
  detail?: string;
  trailing?: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
    >
      <NetworkMark type={type} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{title}</span>
        {detail && <span className="block truncate text-xs text-muted-foreground">{detail}</span>}
      </span>
      {trailing}
    </button>
  );
}

function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between px-2 pb-1 pt-3 text-xs font-medium uppercase tracking-wide text-muted-foreground first:pt-1">
      <span>{children}</span>
      {action}
    </div>
  );
}

/** The whole metro line with the next trains towards one end, like the line view in the iOS app. */
function MetroLine({ onPick }: { onPick: (ref: StopRef) => void }) {
  const [openLine, setOpenLine] = useState(false);
  const [direction, setDirection] = useState<DireccionMetro>(DireccionMetro.Armilla);
  const [arrivals, setArrivals] = useState<LlegadasMetro[] | null>(null);

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem("direccionMetro") ?? "null");
      if (stored === DireccionMetro.Albolote || stored === DireccionMetro.Armilla) setDirection(stored);
    } catch {
      // Unreadable stored direction: keep the default.
    }
  }, []);

  useEffect(() => {
    if (!openLine) return;
    let active = true;
    const load = () => {
      if (document.hidden) return;
      getLlegadasMetro()
        .then((data) => active && setArrivals(data))
        .catch(() => undefined);
    };
    load();
    const interval = setInterval(load, 15000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [openLine]);

  const change = (value: DireccionMetro) => {
    setDirection(value);
    localStorage.setItem("direccionMetro", JSON.stringify(value));
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpenLine(!openLine)}
        className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left transition-colors hover:bg-accent"
        aria-expanded={openLine}
      >
        <NetworkMark type="metro" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium">Metro de Granada</span>
          <span className="block text-xs text-muted-foreground">Toda la línea, con los próximos trenes</span>
        </span>
        <ChevronDownIcon className={`h-4 w-4 text-muted-foreground transition-transform ${openLine ? "rotate-180" : ""}`} />
      </button>
      {openLine && (
        <div className="px-2 pb-2">
          <div className="mb-2 grid grid-cols-2 gap-1 rounded-md border p-0.5 text-xs font-medium">
            {[DireccionMetro.Albolote, DireccionMetro.Armilla].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => change(d)}
                className={`rounded-sm py-1.5 transition-colors ${direction === d ? "bg-primary text-primary-foreground" : "hover:bg-accent"}`}
              >
                Hacia {d}
              </button>
            ))}
          </div>
          {arrivals === null ? (
            <div className="flex items-center justify-center gap-2 py-4 text-xs text-muted-foreground">
              <Loader2Icon className="h-3.5 w-3.5 animate-spin" /> Cargando trenes...
            </div>
          ) : (
            <ol className="relative ml-2.5 border-l-2 border-[#e11d48]/60">
              {(direction === DireccionMetro.Albolote ? [...arrivals].reverse() : arrivals).map((entry) => {
                const times = entry.proximos.filter((p) => p.direccion === direction).slice(0, 2);
                return (
                  <li key={entry.parada.id}>
                    <button
                      type="button"
                      onClick={() => onPick({ type: "metro", id: entry.parada.id, nombre: entry.parada.nombre, detalle: "Metro" })}
                      className="relative flex w-full items-center gap-2 rounded-md py-1.5 pl-4 pr-1 text-left text-sm transition-colors hover:bg-accent"
                    >
                      <span className="absolute -left-[5px] h-2 w-2 rounded-full border-2 border-[#e11d48] bg-background" />
                      <span className="min-w-0 flex-1 truncate">{entry.parada.nombre}</span>
                      <span className="flex-shrink-0 text-xs tabular-nums text-muted-foreground">
                        {times.length === 0 ? "—" : times.map((t) => (t.minutos === 0 ? "<1" : t.minutos)).join(" · ") + " min"}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      )}
    </>
  );
}

function NetworksSummary({ networks, metro }: { networks: Networks; metro: boolean }) {
  return (
    <span className="flex items-center gap-1">
      {networks !== "consorcio" && <NetworkMark type="bus" size="sm" />}
      {networks !== "urban" && <NetworkMark type="ctagr" size="sm" />}
      {metro && <NetworkMark type="metro" size="sm" />}
    </span>
  );
}

export function SearchPanel({
  index,
  loading,
  networks,
  metroVisible,
  lines,
  onNetworks,
  onMetro,
  onLines,
  favorites,
  recents,
  onClearRecents,
  position,
  onLocate,
  onPick,
  onPickRef,
}: SearchPanelProps) {
  const { theme, setTheme } = useTheme();
  const [aboutOpen, setAboutOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => searchStops(index, query, networks, metroVisible), [index, query, networks, metroVisible]);
  const nearby = useMemo(
    () => (position ? nearestStops(index, position, networks, metroVisible) : []),
    [index, position, networks, metroVisible]
  );
  const favoriteKeys = useMemo(() => new Set(favorites.map((f) => stopKey(f.type, f.id))), [favorites]);

  const open = focused || query.length > 0;
  const close = () => {
    setFocused(false);
    setQuery("");
    inputRef.current?.blur();
  };
  const pick = (item: StopItem) => {
    onPick(item);
    close();
  };
  const pickRef = (ref: StopRef) => {
    onPickRef(ref);
    close();
  };

  return (
    <>
      <About open={aboutOpen} onOpenChange={setAboutOpen} />
      <div className="pointer-events-none absolute inset-x-3 top-3 z-[1000] flex flex-col gap-2 md:right-auto md:w-[380px]">
        <div className="pointer-events-auto flex items-center gap-1 rounded-lg border bg-background px-3 shadow-sm">
          <SearchIcon className="h-4 w-4 flex-shrink-0 text-muted-foreground" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => setFocused(true)}
            placeholder="Busca una parada, un número o una estación"
            aria-label="Buscar parada"
            className="h-11 min-w-0 flex-1 bg-transparent px-2 text-sm outline-none placeholder:text-muted-foreground"
          />
          {open ? (
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={close} aria-label="Cerrar búsqueda">
              <XIcon className="h-4 w-4" />
            </Button>
          ) : (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-8 gap-1 px-1.5" aria-label="Qué se muestra en el mapa">
                  <NetworksSummary networks={networks} metro={metroVisible} />
                  <ChevronDownIcon className="h-3.5 w-3.5 text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="z-[1100] w-64">
                <DropdownMenuLabel>Autobuses</DropdownMenuLabel>
                <DropdownMenuRadioGroup value={networks} onValueChange={(v) => onNetworks(v as Networks)}>
                  <DropdownMenuRadioItem value="both">Urbano y Consorcio</DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="urban">Solo urbano</DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="consorcio">Solo Consorcio</DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
                <DropdownMenuSeparator />
                <DropdownMenuCheckboxItem checked={metroVisible} onCheckedChange={onMetro}>
                Metro
                </DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem checked={lines} onCheckedChange={onLines}>
                Dibujar recorrido de las líneas
                </DropdownMenuCheckboxItem>
                <DropdownMenuSeparator />
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>
                    <SlidersHorizontalIcon className="h-4 w-4" /> Tema
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="z-[1100]">
                    <DropdownMenuRadioGroup value={theme ?? "system"} onValueChange={setTheme}>
                      <DropdownMenuRadioItem value="light">Claro</DropdownMenuRadioItem>
                      <DropdownMenuRadioItem value="dark">Oscuro</DropdownMenuRadioItem>
                      <DropdownMenuRadioItem value="system">Sistema</DropdownMenuRadioItem>
                    </DropdownMenuRadioGroup>
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                <DropdownMenuItem onSelect={() => setAboutOpen(true)}>
                  <InfoIcon className="h-4 w-4" /> Información
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/privacy">Privacidad</Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>

        {!open && favorites.length > 0 && (
          <div className="pointer-events-auto -mx-3 flex gap-2 overflow-x-auto px-3 pb-1 md:mx-0 md:px-0 [scrollbar-width:none]">
            {favorites.map((f) => (
              <button
                key={stopKey(f.type, f.id)}
                type="button"
                onClick={() => onPickRef(f)}
                className="flex flex-shrink-0 items-center gap-1.5 rounded-full border bg-background py-1 pl-1.5 pr-3 text-xs font-medium shadow-sm transition-colors hover:bg-accent"
              >
                <NetworkMark type={f.type} size="sm" />
                <span className="max-w-[140px] truncate">{f.nombre}</span>
              </button>
            ))}
          </div>
        )}

        {open && (
          <div className="pointer-events-auto max-h-[calc(100dvh-96px)] overflow-y-auto rounded-lg border bg-background p-1 shadow-sm">
            {query.trim().length > 0 ? (
              loading && index.length === 0 ? (
                <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
                  <Loader2Icon className="h-4 w-4 animate-spin" /> Cargando paradas...
                </div>
              ) : results.length === 0 ? (
                <div className="px-3 py-8 text-center text-sm text-muted-foreground">
                Nada para «{query}».
                  <div className="mt-1 text-xs">Prueba con el número de la parada o parte del nombre.</div>
                </div>
              ) : (
                results.map((item) => (
                  <Row
                    key={stopKey(item.type, item.id)}
                    type={item.type}
                    title={item.nombre}
                    detail={item.detalle}
                    trailing={
                      favoriteKeys.has(stopKey(item.type, item.id)) ? (
                        <StarIcon className="h-3.5 w-3.5 fill-current text-amber-500" />
                      ) : undefined
                    }
                    onClick={() => pick(item)}
                  />
                ))
              )
            ) : (
              <>
                {favorites.length > 0 && (
                  <>
                    <SectionTitle>Favoritos</SectionTitle>
                    {favorites.map((f) => (
                      <Row
                        key={stopKey(f.type, f.id)}
                        type={f.type}
                        title={f.nombre}
                        detail={f.detalle}
                        trailing={<StarIcon className="h-3.5 w-3.5 fill-current text-amber-500" />}
                        onClick={() => pickRef(f)}
                      />
                    ))}
                  </>
                )}
                {recents.length > 0 && (
                  <>
                    <SectionTitle
                      action={
                        <button type="button" onClick={onClearRecents} className="normal-case tracking-normal hover:text-foreground">
                        Borrar
                        </button>
                      }
                    >
                    Recientes
                    </SectionTitle>
                    {recents.map((r) => (
                      <Row key={stopKey(r.type, r.id)} type={r.type} title={r.nombre} detail={r.detalle} onClick={() => pickRef(r)} />
                    ))}
                  </>
                )}
                {metroVisible && (
                  <>
                    <SectionTitle>Metro</SectionTitle>
                    <MetroLine onPick={pickRef} />
                  </>
                )}
                <SectionTitle>Cerca de ti</SectionTitle>
                {position ? (
                  nearby.map(({ item, meters }) => (
                    <Row
                      key={stopKey(item.type, item.id)}
                      type={item.type}
                      title={item.nombre}
                      detail={item.detalle}
                      trailing={<span className="text-xs tabular-nums text-muted-foreground">{formatDistance(meters)}</span>}
                      onClick={() => pick(item)}
                    />
                  ))
                ) : (
                  <button
                    type="button"
                    onClick={onLocate}
                    className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left text-sm transition-colors hover:bg-accent"
                  >
                    <CrosshairIcon className="h-4 w-4 flex-shrink-0 text-muted-foreground" />
                    <span>
                    Usar mi ubicación
                      <span className="block text-xs text-muted-foreground">Para ver las paradas más cercanas</span>
                    </span>
                  </button>
                )}
                {favorites.length === 0 && recents.length === 0 && (
                  <p className="px-2 pb-2 pt-3 text-xs text-muted-foreground">
                  Aquí aparecerán tus paradas favoritas y las últimas que consultes. Marca una con la estrella.
                  </p>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </>
  );
}
