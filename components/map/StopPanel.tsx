"use client";

import { CircleOffIcon, Loader2Icon, StarIcon, XIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { CtagrArrivals, CtagrFocus } from "@/components/ctagr/CtagrArrivals";
import { Share } from "@/components/common/Share";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LlegadasBus, LineaBus, ParadaBus } from "@/interfaces/bus";
import { VehiculoCtagr } from "@/interfaces/ctagr";
import { DireccionMetro, LlegadasMetro, ParadaMetro } from "@/interfaces/metro";
import { getLlegadasBus } from "@/lib/bus";
import { getLlegadasMetroParada } from "@/lib/metro";
import { SelectedStop } from "@/lib/stops";

import { LineBadge } from "./LineBadge";
import { StopGlyph, StopPill } from "./NetworkMark";

function Loading({ text }: { text: string }) {
  return (
    <div className="flex items-center justify-center py-8 text-sm text-muted-foreground">
      <Loader2Icon className="mr-2 h-4 w-4 animate-spin" /> {text}
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-8 text-sm text-muted-foreground">
      <CircleOffIcon className="mb-2 h-5 w-5" />
      {text}
    </div>
  );
}

function Minutes({ minutes }: { minutes: number }) {
  return minutes === 0 ? (
    <Badge variant="destructive">&lt; 1 min</Badge>
  ) : (
    <Badge variant="secondary" className="tabular-nums">
      {minutes} min
    </Badge>
  );
}

/** Polls `load` every `every` ms and keeps the last answer while a new one is on its way. */
function usePolling<T>(load: () => Promise<T | null>, key: string, every: number) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    setData(null);
    setLoading(true);
    const run = async () => {
      try {
        const next = await load();
        if (active) setData(next);
      } catch {
        if (active) setData(null);
      } finally {
        if (active) setLoading(false);
      }
    };
    run();
    const interval = setInterval(run, every);
    return () => {
      active = false;
      clearInterval(interval);
    };
    // `load` is rebuilt on every render; the stop key is what restarts the polling.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, every]);
  return { data, loading };
}

function BusArrivals({ parada, busLineasMap }: { parada: ParadaBus; busLineasMap: Map<string, LineaBus> }) {
  const { data, loading } = usePolling<LlegadasBus>(() => getLlegadasBus(parada.id), String(parada.id), 10000);
  if (loading && !data) return <Loading text="Cargando datos..." />;

  // One row per line with its next times, titled with the line's own name from the API
  // (the `destino` of each arrival comes in capitals), like the iOS app.
  const groups: { id: string; linea: LineaBus; minutes: number[]; destino: string }[] = [];
  for (const proximo of data?.proximos ?? []) {
    let group = groups.find((g) => g.id === proximo.linea.id);
    if (!group) {
      group = { id: proximo.linea.id, linea: proximo.linea, minutes: [], destino: proximo.destino };
      groups.push(group);
    }
    group.minutes.push(proximo.minutos);
  }
  groups.forEach((g) => g.minutes.sort((a, b) => a - b));
  groups.sort((a, b) => a.minutes[0] - b.minutes[0]);

  if (groups.length === 0) return <Empty text="No hay autobuses aproximándose" />;
  return (
    <div className="flex flex-col">
      {groups.map((group) => {
        const info = busLineasMap.get(group.id);
        return (
          <div key={group.id} className="flex min-h-11 items-center gap-3 py-1">
            <LineBadge
              id={group.id}
              color={info?.color || group.linea.color}
              textColor={info?.text_color || group.linea.text_color}
            />
            <div className="min-w-0 flex-1 truncate text-sm">{info?.nombre || group.linea.nombre || group.destino || group.id}</div>
            <div className="flex flex-shrink-0 gap-1.5">
              {group.minutes.slice(0, 3).map((m, i) => (
                <Minutes key={i} minutes={m} />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function MetroDirection({ title, times }: { title: string; times: number[] }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
      <div className="text-sm">
        <span className="text-muted-foreground">Dirección </span>
        <span className="font-medium">{title}</span>
      </div>
      <div className="flex gap-1.5">
        {times.length > 0 ? (
          times.map((m, i) => <Minutes key={i} minutes={m} />)
        ) : (
          <span className="text-sm text-muted-foreground">Sin trenes</span>
        )}
      </div>
    </div>
  );
}

function MetroArrivals({ parada }: { parada: ParadaMetro }) {
  const { data, loading } = usePolling<LlegadasMetro>(() => getLlegadasMetroParada(parada.id), parada.id, 10000);
  if (loading && !data) return <Loading text="Cargando llegadas..." />;
  if (!data || data.proximos.length === 0) return <Empty text="Sin información de trenes" />;
  const minutesTo = (d: DireccionMetro) => data.proximos.filter((p) => p.direccion === d).map((p) => p.minutos);
  return (
    <div className="flex flex-col divide-y">
      <MetroDirection title="Albolote" times={minutesTo(DireccionMetro.Albolote)} />
      <MetroDirection title="Armilla" times={minutesTo(DireccionMetro.Armilla)} />
    </div>
  );
}

type StopPanelProps = {
  stop: SelectedStop | null;
  busLineasMap: Map<string, LineaBus>;
  favorite: boolean;
  onFavorite: () => void;
  onClose: () => void;
  ctagrFocus: CtagrFocus;
  onCtagrFocus: (focus: CtagrFocus) => void;
  onVehicles: (vehicles: VehiculoCtagr[]) => void;
};

/**
 * The stop sheet: a bottom sheet on phones and a card under the search bar on wide screens.
 * It never covers the whole map and does not block it, so the map stays usable while it is open.
 */
export function StopPanel({ stop, busLineasMap, favorite, onFavorite, onClose, ctagrFocus, onCtagrFocus, onVehicles }: StopPanelProps) {
  if (!stop) return null;
  return (
    <div className="absolute inset-x-0 bottom-0 z-[900] md:inset-x-auto md:bottom-auto md:left-3 md:top-[116px] md:w-[380px]">
      <div className="flex max-h-[52dvh] flex-col rounded-t-lg border bg-background shadow-sm md:max-h-[calc(100dvh-132px)] md:rounded-lg">
        <div className="flex items-start gap-3 border-b p-3">
          <StopGlyph type={stop.type} />
          <div className="min-w-0 flex-1">
            <h2 className="flex items-center gap-2 text-sm font-semibold leading-6">
              <StopPill type={stop.type} code={String(stop.parada.id)} />
              <span className="truncate">{stop.parada.nombre}</span>
            </h2>
            {stop.type === "ctagr" && stop.parada.municipio && (
              <p className="truncate text-xs text-muted-foreground">Consorcio · {stop.parada.municipio}</p>
            )}
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={onFavorite}
            aria-label={favorite ? "Quitar de favoritos" : "Añadir a favoritos"}
            aria-pressed={favorite}
          >
            <StarIcon className={`h-4 w-4 ${favorite ? "fill-current text-amber-500" : ""}`} />
          </Button>
          <Share compact />
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onClose} aria-label="Cerrar">
            <XIcon className="h-4 w-4" />
          </Button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-3 pb-6 md:pb-3">
          <h3 className="mb-2 text-sm font-semibold">Próximos buses</h3>
          {stop.type === "bus" && <BusArrivals parada={stop.parada} busLineasMap={busLineasMap} />}
          {stop.type === "ctagr" && <CtagrArrivals parada={stop.parada} focus={ctagrFocus} onFocus={onCtagrFocus} onVehicles={onVehicles} />}
          {stop.type === "metro" && <MetroArrivals parada={stop.parada} />}
        </div>
      </div>
    </div>
  );
}
