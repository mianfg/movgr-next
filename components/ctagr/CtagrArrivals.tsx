"use client";

import { CircleOffIcon, ClockIcon, Loader2Icon, RadioIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { HorarioCtagr, HorarioLineaCtagr, LlegadasCtagr, ParadaCtagr, ProximoCtagr, VehiculoCtagr } from "@/interfaces/ctagr";
import { getHorarioCtagr, getLlegadasCtagr } from "@/lib/ctagr";

import { CtagrBadge } from "./CtagrBadge";

export type CtagrFocus = { lineId: string; sentido?: number } | null;

type Service = {
  key: string;
  lineId: string;
  sentido?: number;
  destino: string;
  next: ProximoCtagr;
  live: boolean;
};

function madridMinutes(date: Date): number {
  const parts = new Intl.DateTimeFormat("es-ES", {
    timeZone: "Europe/Madrid",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 0) % 24;
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return hour * 60 + minute;
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function groupServices(proximos: ProximoCtagr[]): Service[] {
  const byKey = new Map<string, Service>();
  for (const p of proximos) {
    const key = `${p.linea.id}-${p.sentido ?? ""}`;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, {
        key,
        lineId: p.linea.id,
        sentido: p.sentido,
        destino: p.destino,
        next: p,
        live: p.en_ruta,
      });
    } else if (p.en_ruta) {
      existing.live = true;
    }
  }
  return Array.from(byKey.values());
}

function DayChips({ entry, now }: { entry: HorarioLineaCtagr; now: number }) {
  const nextIndex = entry.horas.findIndex((h) => toMinutes(h) >= now);
  const items: { kind: "past" | "now" | "next" | "later"; hora?: string }[] = [];
  entry.horas.forEach((hora, i) => {
    if (i === nextIndex) items.push({ kind: "now" });
    const kind = toMinutes(hora) < now ? "past" : i === nextIndex ? "next" : "later";
    items.push({ kind, hora });
  });
  if (nextIndex === -1) items.push({ kind: "now" });

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {items.map((item, i) => {
        if (item.kind === "now") {
          return (
            <span key={`now-${i}`} className="px-1 text-[11px] font-bold text-[#15803d] dark:text-green-400">
              ▸ Ahora
            </span>
          );
        }
        if (item.kind === "past") {
          return (
            <span key={i} className="px-2 py-0.5 text-xs tabular-nums text-muted-foreground/60 line-through" title="Ya pasó">
              {item.hora}
            </span>
          );
        }
        if (item.kind === "next") {
          return (
            <span key={i} className="rounded-full bg-[#15803d] px-2.5 py-0.5 text-xs font-bold tabular-nums text-white" title="Siguiente salida">
              {item.hora}
            </span>
          );
        }
        return (
          <span key={i} className="rounded-full border border-border px-2 py-0.5 text-xs tabular-nums">
            {item.hora}
          </span>
        );
      })}
    </div>
  );
}

function Status({ service }: { service: Service }) {
  return service.live ? (
    <span className="flex items-center gap-1 text-xs font-semibold text-[#15803d] dark:text-green-400">
      <RadioIcon className="h-3 w-3" /> En ruta
    </span>
  ) : (
    <span className="flex items-center gap-1 text-xs text-muted-foreground">
      <ClockIcon className="h-3 w-3" /> Horario
    </span>
  );
}

type CtagrArrivalsProps = {
  parada: ParadaCtagr;
  focus: CtagrFocus;
  onFocus: (focus: CtagrFocus) => void;
  onVehicles?: (vehicles: VehiculoCtagr[]) => void;
};

export function CtagrArrivals({ parada, focus, onFocus, onVehicles }: CtagrArrivalsProps) {
  const [llegadas, setLlegadas] = useState<LlegadasCtagr | null>(null);
  const [horario, setHorario] = useState<HorarioCtagr | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [now, setNow] = useState(() => madridMinutes(new Date()));

  useEffect(() => {
    let active = true;
    setLlegadas(null);
    setHorario(null);
    setIsLoading(true);
    const load = async () => {
      if (document.hidden) return;
      try {
        const data = await getLlegadasCtagr(parada.id);
        if (active) {
          setLlegadas(data);
          onVehicles?.(data?.vehiculos ?? []);
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };
    load();
    getHorarioCtagr(parada.id).then((h) => active && setHorario(h)).catch(() => undefined);
    const interval = setInterval(load, 15000);
    const clock = setInterval(() => setNow(madridMinutes(new Date())), 30000);
    return () => {
      active = false;
      clearInterval(interval);
      clearInterval(clock);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parada.id]);

  const services = useMemo(() => (llegadas ? groupServices(llegadas.proximos) : []), [llegadas]);

  const entryFor = (service: Service) =>
    horario?.lineas.find((l) => l.linea.id === service.lineId && (service.sentido == null || l.sentido === service.sentido));

  const orphans = useMemo(
    () =>
      (horario?.lineas ?? []).filter(
        (entry) => !services.some((s) => s.lineId === entry.linea.id && (s.sentido == null || s.sentido === entry.sentido))
      ),
    [horario, services]
  );

  // The map follows one line: the first service, until the user picks another.
  useEffect(() => {
    if (!focus && services.length > 0) {
      onFocus({ lineId: services[0].lineId, sentido: services[0].sentido });
    }
  }, [focus, services, onFocus]);

  if (isLoading && !llegadas) {
    return (
      <div className="flex items-center justify-center py-8 text-sm text-muted-foreground">
        <Loader2Icon className="mr-2 h-4 w-4 animate-spin" /> Cargando horario...
      </div>
    );
  }

  if (services.length === 0 && orphans.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-sm text-muted-foreground">
        <CircleOffIcon className="mb-2 h-5 w-5" />
        No hay servicios en esta parada
      </div>
    );
  }

  const anyLive = services.some((s) => s.live);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          {anyLive ? <RadioIcon className="h-3 w-3 text-[#15803d]" /> : <ClockIcon className="h-3 w-3" />}
          {anyLive ? "Hay autobuses en ruta" : "Solo horario"}
        </span>
        {horario && horario.lineas.length > 0 && (
          <span className="tabular-nums">
            <span className="line-through opacity-60">08:15</span> ya pasó ·{" "}
            <span className="rounded-full bg-[#15803d] px-1.5 text-white">08:45</span> siguiente
          </span>
        )}
      </div>

      {services.map((service) => {
        const entry = entryFor(service);
        const isFocus = focus?.lineId === service.lineId && (focus.sentido == null || focus.sentido === service.sentido);
        return (
          <button
            key={service.key}
            type="button"
            onClick={() => onFocus({ lineId: service.lineId, sentido: service.sentido })}
            className={`flex flex-col gap-2 rounded-2xl bg-muted/50 p-3 text-left transition ${isFocus ? "ring-2 ring-[#15803d]/60" : ""}`}
          >
            <div className="flex items-center gap-3">
              <CtagrBadge id={service.lineId} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">{service.destino}</div>
                <Status service={service} />
              </div>
              <div className="flex-shrink-0 text-right">
                <div
                  className={`rounded-full px-2.5 py-0.5 text-sm font-bold tabular-nums ${
                    service.live ? "bg-[#15803d] text-white" : "border border-[#15803d]/50"
                  }`}
                >
                  {service.next.hora}
                </div>
                <div className="mt-0.5 text-xs text-muted-foreground">
                  {service.next.minutos === 0 ? "en <1 min" : `en ${service.next.minutos} min`}
                </div>
              </div>
            </div>
            {entry && <DayChips entry={entry} now={now} />}
          </button>
        );
      })}

      {orphans.map((entry) => (
        <div key={`${entry.linea.id}-${entry.sentido}`} className="flex flex-col gap-2 rounded-2xl bg-muted/50 p-3">
          <div className="flex items-center gap-3">
            <CtagrBadge id={entry.linea.id} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">{entry.destino}</div>
              <span className="text-xs text-muted-foreground">No quedan salidas hoy</span>
            </div>
          </div>
          <DayChips entry={entry} now={now} />
        </div>
      ))}

      <p className="text-[11px] text-muted-foreground">
        Horarios oficiales del Consorcio, ajustados a esta parada; pueden variar por tráfico u obras. El GPS no está en
        todos los autobuses: sin GPS no significa sin servicio.
      </p>
    </div>
  );
}
