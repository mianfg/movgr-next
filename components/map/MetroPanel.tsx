"use client";

import clsx from "clsx";
import { ArrowUpDownIcon, ChevronsUpIcon, CircleOffIcon, CloudAlertIcon, Loader2Icon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Share } from "@/components/common/Share";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DireccionMetro, LlegadasMetro } from "@/interfaces/metro";
import { getLlegadasMetro } from "@/lib/metro";

type MetroPanelProps = {
  selectedId: string | null;
  direccion: DireccionMetro;
  inverted: boolean;
  onSelect: (id: string | null) => void;
  onDireccion: (direccion: DireccionMetro) => void;
  onInvert: () => void;
};

function LiveStatus({ online }: { online: boolean }) {
  return (
    <div className="inline-flex items-center gap-2 text-xs">
      <span>{online ? "En directo" : "Sin conexión"}</span>
      {online ? (
        <span className="relative flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
        </span>
      ) : (
        <span className="inline-flex h-2.5 w-2.5 rounded-full bg-yellow-500" />
      )}
    </div>
  );
}

/**
 * The metro, on its own: pick a station and a direction, and see the whole line with the next trains.
 * Same layout as the original web: station and direction selectors, the line with a dot per station,
 * the chosen station highlighted, and "invert order" for vertical vs. reversed reading.
 */
export function MetroPanel({ selectedId, direccion, inverted, onSelect, onDireccion, onInvert }: MetroPanelProps) {
  const [llegadas, setLlegadas] = useState<LlegadasMetro[]>([]);
  const [online, setOnline] = useState(true);
  const [loading, setLoading] = useState(true);
  const selectedRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (document.hidden) return;
      try {
        const data = await getLlegadasMetro();
        if (active) {
          setLlegadas(data);
          setOnline(true);
        }
      } catch {
        if (active) setOnline(false);
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    const interval = setInterval(load, 10000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    if (!selectedId || !selectedRef.current) return;
    const timeout = setTimeout(() => selectedRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 0);
    return () => clearTimeout(timeout);
  }, [selectedId, llegadas.length]);

  const rotate = inverted ? direccion !== DireccionMetro.Armilla : direccion === DireccionMetro.Armilla;
  const display = inverted ? [...llegadas].reverse() : llegadas;
  const selectedIndex = display.findIndex((l) => l.parada.id === selectedId);

  return (
    <div className="flex min-h-0 flex-col rounded-t-lg border bg-background shadow-sm md:max-h-[calc(100dvh-84px)] md:rounded-lg max-md:max-h-[58dvh]">
      <div className="flex gap-2 border-b p-3">
        <div className="min-w-0 flex-[3]">
          <Select value={selectedId ?? undefined} onValueChange={(v) => onSelect(v)}>
            <SelectTrigger className="w-full" aria-label="Parada de metro">
              <SelectValue placeholder="Elige una parada" />
            </SelectTrigger>
            <SelectContent className="z-[1200]">
              <SelectGroup>
                <SelectLabel>Parada</SelectLabel>
                {display.map((l) => (
                  <SelectItem key={l.parada.id} value={l.parada.id}>
                    {l.parada.nombre}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
        <div className="min-w-0 flex-[2]">
          <Select value={direccion} onValueChange={(v) => onDireccion(v as DireccionMetro)}>
            <SelectTrigger className="w-full" aria-label="Sentido">
              <ChevronsUpIcon className={clsx("mr-2 h-5 w-5 transition-all", rotate && "rotate-180")} />
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="z-[1200]">
              <SelectGroup>
                <SelectLabel>Sentido</SelectLabel>
                <SelectItem value={DireccionMetro.Armilla}>Armilla</SelectItem>
                <SelectItem value={DireccionMetro.Albolote}>Albolote</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
        {selectedId && <Share compact />}
      </div>

      <div className="flex items-center justify-between px-4 pb-1 pt-3">
        <h2 className="text-sm font-semibold">Próximos trenes</h2>
        {(!loading || llegadas.length > 0) && <LiveStatus online={online} />}
      </div>

      <div className="relative min-h-0 flex-1 overflow-y-auto px-4 pt-3">
        <ol className="relative ml-3 border-s border-zinc-300 dark:border-zinc-700">
          {display.map((llegada, index) => {
            const isSelected = llegada.parada.id === selectedId;
            const times = llegada.proximos.filter((p) => p.direccion === direccion);
            const near = selectedIndex >= 0 && (index === selectedIndex || index === selectedIndex - 1);
            return (
              <li key={llegada.parada.id} ref={isSelected ? selectedRef : null}>
                <button
                  type="button"
                  onClick={() => onSelect(llegada.parada.id)}
                  className="mb-4 ms-4 block h-8 w-[calc(100%-1rem)] py-1 text-left"
                >
                  <span
                    className={clsx(
                      "absolute -start-1.5 mt-1.5 h-3 w-3 rounded-full border border-white dark:border-black",
                      isSelected ? "bg-zinc-500 dark:bg-white" : "bg-zinc-300 dark:bg-zinc-700"
                    )}
                  />
                  <span className={clsx("flex w-full items-center gap-4", selectedId && !isSelected && "opacity-30")}>
                    <span className="min-w-0 max-w-[60%] flex-1 truncate text-sm">{llegada.parada.nombre}</span>
                    <span className="ml-auto flex flex-shrink-0 gap-2">
                      {times.map((p, i) =>
                        p.minutos === 0 ? (
                          <Badge key={i} variant="destructive">&lt; 1 min</Badge>
                        ) : (
                          <Badge key={i} variant="secondary">{p.minutos} min</Badge>
                        )
                      )}
                      {times.length === 0 && (
                        <Badge variant="outline" className="font-normal">
                          <CircleOffIcon className="mr-2 h-3 w-3" />
                          Sin trenes
                        </Badge>
                      )}
                    </span>
                  </span>
                </button>
                {index !== display.length - 1 && (
                  <ChevronsUpIcon
                    className={clsx(
                      "-ml-2 -mt-4 mb-0 h-4 w-4 transition-all",
                      rotate && "rotate-180",
                      near ? "text-zinc-500 dark:text-zinc-300" : "text-zinc-300 dark:text-zinc-700"
                    )}
                  />
                )}
              </li>
            );
          })}
        </ol>
        {loading && llegadas.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/80 text-sm">
            <Loader2Icon className="mr-2 h-4 w-4 animate-spin" /> Cargando datos...
          </div>
        )}
        {!online && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-1 bg-background/90 p-8 text-center">
            <div className="flex items-center gap-2 text-sm font-medium">
              <CloudAlertIcon className="h-4 w-4" /> Sin conexión
            </div>
            <div className="text-sm">La información no puede actualizarse. Comprueba tu conexión a Internet</div>
            <div className="text-xs text-muted-foreground">Se reintentará en unos segundos</div>
          </div>
        )}
      </div>

      {!(loading && llegadas.length === 0) && (
        <Button onClick={onInvert} variant="outline" className="h-8 w-full rounded-none rounded-b-md border-x-0 border-b-0 text-xs">
          <ArrowUpDownIcon className={clsx("h-3 w-3 transition-all", rotate && "rotate-180")} />
          Invertir orden
        </Button>
      )}
    </div>
  );
}
