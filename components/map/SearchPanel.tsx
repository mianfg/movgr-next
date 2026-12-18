"use client";

import {
  ChevronDownIcon,
  ClockIcon,
  MapPinIcon,
  BusFrontIcon,
  TramFrontIcon,
  InfoIcon,
  Loader2Icon,
  SearchIcon,
  SlidersHorizontalIcon,
  StarIcon,
  XIcon,
} from "lucide-react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { useMemo, useRef, useState } from "react";

import { About } from "@/components/common/About";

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

import { NetworkMark, StopGlyph, StopPill } from "./NetworkMark";

export type Mode = "bus" | "metro";

type SearchPanelProps = {
  index: StopItem[];
  loading: boolean;
  networks: Networks;
  mode: Mode;
  onMode: (mode: Mode) => void;
  lines: boolean;
  onNetworks: (value: Networks) => void;
  onLines: (value: boolean) => void;
  favorites: StopRef[];
  recents: StopRef[];
  onClearRecents: () => void;
  position: { lat: number; lon: number } | null;
  onLocate: () => void;
  onPick: (item: StopItem) => void;
  onPickRef: (ref: StopRef) => void;
};

/** One stop, as in the iOS app: glyph, number capsule, name, distance underneath and the favourite star. */
function Row({
  type,
  id,
  title,
  distance,
  favorite,
  onClick,
}: {
  type: StopItem["type"];
  id: string;
  title: string;
  distance?: string;
  favorite?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
    >
      <StopGlyph type={type} />
      <StopPill type={type} code={id} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm">{title}</span>
        {distance && <span className="block text-xs text-muted-foreground">{distance}</span>}
      </span>
      {favorite && <StarIcon className="h-3.5 w-3.5 flex-shrink-0 fill-current text-yellow-500" />}
    </button>
  );
}

function SectionTitle({ icon, children, action }: { icon?: React.ReactNode; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between px-2 pb-1 pt-4 first:pt-2">
      <span className="flex items-center gap-1.5 text-sm font-semibold">
        {icon}
        {children}
      </span>
      {action}
    </div>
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
  mode,
  onMode,
  lines,
  onNetworks,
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
  const metroVisible = false; // metro has its own mode; the bus search never lists stations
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
        <div className="pointer-events-auto flex items-center gap-2">
          <div className="grid h-[42px] min-w-0 flex-1 grid-cols-2 gap-1 rounded-lg border bg-background p-1 shadow-sm">
            {(["bus", "metro"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onMode(m)}
                aria-pressed={mode === m}
                className={`flex items-center justify-center gap-2 rounded-md text-sm font-medium transition-colors ${
                  mode === m ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground"
                }`}
              >
                {m === "bus" ? <BusFrontIcon className="h-4 w-4" /> : <TramFrontIcon className="h-4 w-4" />}
                {m === "bus" ? "Bus" : "Metro"}
              </button>
            ))}
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon" className="h-[42px] w-[42px] flex-shrink-0 bg-background shadow-sm" aria-label="Ajustes">
                <SlidersHorizontalIcon className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="z-[1100] w-64">
              <DropdownMenuCheckboxItem checked={lines} onCheckedChange={onLines}>
                <span className="flex flex-col">
                  <span>Dibujar recorrido de las líneas</span>
                  <span className="text-xs text-muted-foreground">
                    {mode === "metro" ? "La línea del metro" : "Las de la parada que elijas"}
                  </span>
                </span>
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
        </div>
        {mode === "bus" && (
          <div className="pointer-events-auto flex items-center gap-1 rounded-lg border bg-background px-3 shadow-sm">
            <SearchIcon className="h-4 w-4 flex-shrink-0 text-muted-foreground" />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => setFocused(true)}
              placeholder="Buscar parada..."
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
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        )}

        {mode === "bus" && !open && favorites.length > 0 && (
          <div className="pointer-events-auto -mx-3 flex gap-2 overflow-x-auto px-3 pb-1 md:mx-0 md:px-0 [scrollbar-width:none]">
            {favorites.map((f) => (
              <button
                key={stopKey(f.type, f.id)}
                type="button"
                onClick={() => onPickRef(f)}
                className="flex flex-shrink-0 items-center gap-1.5 rounded-full border bg-background py-1 pl-2.5 pr-3 text-xs font-medium shadow-sm transition-colors hover:bg-accent"
              >
                <StarIcon className="h-3 w-3 fill-current text-yellow-500" />
                <StopPill type={f.type} code={f.id} />
                <span className="max-w-[140px] truncate">{f.nombre}</span>
              </button>
            ))}
          </div>
        )}

        {mode === "bus" && open && (
          <div className="pointer-events-auto max-h-[calc(100dvh-150px)] overflow-y-auto rounded-lg border bg-background px-1 pb-2 shadow-sm">
            {query.trim().length > 0 ? (
              loading && index.length === 0 ? (
                <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
                  <Loader2Icon className="h-4 w-4 animate-spin" /> Cargando datos...
                </div>
              ) : results.length === 0 ? (
                <div className="flex flex-col items-center gap-2 px-3 py-8 text-sm text-muted-foreground">
                  <SearchIcon className="h-6 w-6" />
                  Sin resultados
                </div>
              ) : (
                <>
                  {(["bus", "ctagr"] as const).map((kind) => {
                    const group = results.filter((r) => r.type === kind);
                    if (group.length === 0) return null;
                    return (
                      <div key={kind}>
                        <SectionTitle>{kind === "bus" ? "Bus urbano" : "Consorcio"}</SectionTitle>
                        {group.map((item) => (
                          <Row
                            key={stopKey(item.type, item.id)}
                            type={item.type}
                            id={item.id}
                            title={item.nombre}
                            favorite={favoriteKeys.has(stopKey(item.type, item.id))}
                            onClick={() => pick(item)}
                          />
                        ))}
                      </div>
                    );
                  })}
                </>
              )
            ) : (
              <>
                <SectionTitle icon={<StarIcon className="h-4 w-4" />}>Favoritos</SectionTitle>
                {favorites.length === 0 ? (
                  <p className="px-2 py-1.5 text-xs text-muted-foreground">Marca paradas con la estrella para verlas aquí.</p>
                ) : (
                  favorites.map((f) => (
                    <Row key={stopKey(f.type, f.id)} type={f.type} id={f.id} title={f.nombre} favorite onClick={() => pickRef(f)} />
                  ))
                )}

                <SectionTitle
                  icon={<ClockIcon className="h-4 w-4" />}
                  action={
                    recents.length > 0 ? (
                      <button type="button" onClick={onClearRecents} className="text-xs text-muted-foreground hover:text-foreground">
                        Borrar
                      </button>
                    ) : undefined
                  }
                >
                  Recientes
                </SectionTitle>
                {recents.length === 0 ? (
                  <p className="px-2 py-1.5 text-xs text-muted-foreground">Las paradas que consultes aparecerán aquí.</p>
                ) : (
                  recents.map((r) => (
                    <Row
                      key={stopKey(r.type, r.id)}
                      type={r.type}
                      id={r.id}
                      title={r.nombre}
                      favorite={favoriteKeys.has(stopKey(r.type, r.id))}
                      onClick={() => pickRef(r)}
                    />
                  ))
                )}

                <SectionTitle icon={<MapPinIcon className="h-4 w-4" />}>Cercanas</SectionTitle>
                {!position ? (
                  <div className="flex flex-col items-start gap-2 px-2 py-1.5">
                    <p className="text-xs text-muted-foreground">Activa la ubicación para ver paradas cerca de ti.</p>
                    <Button variant="outline" size="sm" onClick={onLocate}>
                      Activar ubicación
                    </Button>
                  </div>
                ) : nearby.length === 0 ? (
                  <p className="px-2 py-1.5 text-xs text-muted-foreground">No hay paradas cerca ahora mismo.</p>
                ) : (
                  nearby.map(({ item, meters }) => (
                    <Row
                      key={stopKey(item.type, item.id)}
                      type={item.type}
                      id={item.id}
                      title={item.nombre}
                      distance={formatDistance(meters)}
                      favorite={favoriteKeys.has(stopKey(item.type, item.id))}
                      onClick={() => pick(item)}
                    />
                  ))
                )}
              </>
            )}
          </div>
        )}
      </div>
    </>
  );
}
