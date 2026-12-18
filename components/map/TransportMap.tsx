"use client";

import "leaflet/dist/leaflet.css";

import L from "leaflet";
import { LayersIcon, LocateFixedIcon, MinusIcon, PlusIcon } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTheme } from "next-themes";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CircleMarker, MapContainer, Marker, Polyline, TileLayer, useMap, useMapEvents } from "react-leaflet";

import { CtagrFocus } from "@/components/ctagr/CtagrArrivals";
import { Button } from "@/components/ui/button";
import { LineaBus } from "@/interfaces/bus";
import { ParadaBus } from "@/interfaces/bus";
import { ParadaCtagr, VehiculoCtagr } from "@/interfaces/ctagr";
import { LineaBusDetail, LineaMetroDetail } from "@/interfaces/map";
import { ParadaMetro } from "@/interfaces/metro";
import { getLineaBusDetail, getLineasBus, getParadasBus } from "@/lib/bus";
import { getLineaCtagrDetail, getParadasCtagr } from "@/lib/ctagr";
import { getLineaMetroDetail, getParadasMetro } from "@/lib/metro";
import { cachedFetch } from "@/lib/cache";
import { usePlaces } from "@/lib/places";
import { Basemap, useSettings } from "@/lib/settings";
import {
  Networks,
  SelectedStop,
  StopItem,
  StopRef,
  buildIndex,
  networkAllows,
  selectedKey,
  stopKey,
} from "@/lib/stops";

import { DireccionMetro } from "@/interfaces/metro";
import { MetroPanel } from "./MetroPanel";
import { CTAGR_COLOR, METRO_COLOR } from "./NetworkMark";
import { Mode, SearchPanel } from "./SearchPanel";
import { StopPanel } from "./StopPanel";

const GRANADA_CENTER: L.LatLngExpression = [37.176, -3.599];
/** Below this zoom there are too many stops to draw; the search and the locate button still work. */
const MIN_STOP_ZOOM = 13;

// Esri's gray canvases: quiet, flat basemaps (light and dark) so the stops and lines are what stands out.
const BASEMAP = {
  light: {
    base: "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}",
    labels: "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}",
  },
  dark: {
    base: "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
    labels: "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}",
  },
} as const;
const TILE_ATTRIBUTION = "Esri, HERE, Garmin, &copy; OpenStreetMap contributors";

const ctagrIcon = L.divIcon({
  className: "",
  html: `<div style="width:13px;height:13px;border-radius:4px;background:${CTAGR_COLOR};border:2px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.25)"></div>`,
  iconSize: [13, 13],
  iconAnchor: [6.5, 6.5],
});

const vehicleIcon = L.divIcon({
  className: "",
  html: `<div style="width:22px;height:22px;border-radius:6px;background:${CTAGR_COLOR};border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6v6"/><path d="M15 6v6"/><path d="M2 12h19.6"/><path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/><circle cx="7" cy="18" r="2"/><path d="M9 18h5"/><circle cx="16" cy="18" r="2"/></svg></div>`,
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});

const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services";
const SATELLITE_ATTRIBUTION = "Esri, Maxar, Earthstar Geographics, &copy; OpenStreetMap contributors";

function BasemapTiles({ basemap }: { basemap: Basemap }) {
  const { resolvedTheme } = useTheme();
  if (basemap === "streets") {
    return (
      <TileLayer
        key="streets"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />
    );
  }
  if (basemap === "satellite") {
    return (
      <>
        <TileLayer key="sat" attribution={SATELLITE_ATTRIBUTION} url={`${ESRI}/World_Imagery/MapServer/tile/{z}/{y}/{x}`} maxNativeZoom={19} maxZoom={19} />
        <TileLayer key="sat-labels" url={`${ESRI}/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}`} maxNativeZoom={19} maxZoom={19} pane="shadowPane" />
      </>
    );
  }
  if (basemap === "terrain") {
    return (
      <TileLayer key="terrain" attribution={TILE_ATTRIBUTION} url={`${ESRI}/World_Topo_Map/MapServer/tile/{z}/{y}/{x}`} maxNativeZoom={19} maxZoom={19} />
    );
  }
  const tiles = BASEMAP[resolvedTheme === "dark" ? "dark" : "light"];
  return (
    <>
      <TileLayer key={tiles.base} attribution={TILE_ATTRIBUTION} url={tiles.base} maxNativeZoom={16} maxZoom={19} />
      <TileLayer key={tiles.labels} url={tiles.labels} maxNativeZoom={16} maxZoom={19} pane="shadowPane" />
    </>
  );
}

type View = { bounds: L.LatLngBounds; zoom: number };

function ViewWatcher({ onView }: { onView: (view: View) => void }) {
  const map = useMap();
  const report = useCallback(() => onView({ bounds: map.getBounds().pad(0.2), zoom: map.getZoom() }), [map, onView]);
  useMapEvents({ moveend: report, zoomend: report });
  useEffect(report, [report]);
  return null;
}

/** Moves the map to a stop and keeps it clear of the panel that covers part of the screen. */
function FlyToStop({ target }: { target: { key: string; lat: number; lon: number } | null }) {
  const map = useMap();
  useEffect(() => {
    if (!target) return;
    map.setView([target.lat, target.lon], Math.max(map.getZoom(), 16), { animate: false });
    if (window.innerWidth >= 768) map.panBy([-200, 0], { animate: false });
    else map.panBy([0, Math.round(map.getSize().y * 0.2)], { animate: false });
    // Only a new target moves the map, not the panel opening or closing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target?.key]);
  return null;
}

function MapRef({ onMap }: { onMap: (map: L.Map) => void }) {
  const map = useMap();
  useEffect(() => {
    onMap(map);
  }, [map, onMap]);
  return null;
}

type LayersProps = {
  view: View | null;
  busStops: ParadaBus[];
  metroStops: ParadaMetro[];
  ctagrStops: ParadaCtagr[];
  busLineasMap: Map<string, LineaBus>;
  networks: Networks;
  mode: Mode;
  lines: boolean;
  selected: SelectedStop | null;
  busDetails: Record<string, LineaBusDetail>;
  metroDetail: LineaMetroDetail | null;
  ctagrDetail: LineaBusDetail | null;
  ctagrFocus: CtagrFocus;
  vehicles: VehiculoCtagr[];
  position: L.LatLng | null;
  onSelect: (stop: SelectedStop) => void;
};

function Layers({
  view,
  busStops,
  metroStops,
  ctagrStops,
  busLineasMap,
  networks,
  mode,
  lines,
  selected,
  busDetails,
  metroDetail,
  ctagrDetail,
  ctagrFocus,
  vehicles,
  position,
  onSelect,
}: LayersProps) {
  const metroVisible = mode === "metro";
  const visible = mode === "bus" && view != null && view.zoom >= MIN_STOP_ZOOM;
  const inView = useCallback(
    (lat?: number, lon?: number) => lat != null && lon != null && !!view && view.bounds.contains([lat, lon]),
    [view]
  );

  const busVisible = useMemo(
    () => (visible && networkAllows(networks, "bus") ? busStops.filter((s) => inView(s.lat, s.lon)) : []),
    [visible, networks, busStops, inView]
  );
  const ctagrVisible = useMemo(
    () => (visible && networkAllows(networks, "ctagr") ? ctagrStops.filter((s) => inView(s.lat, s.lon)) : []),
    [visible, networks, ctagrStops, inView]
  );
  const metroShown = useMemo(
    () => (metroVisible ? metroStops.filter((s) => s.lat != null && s.lon != null) : []),
    [metroVisible, metroStops]
  );

  const route = (points: { lat: number; lon: number }[]): L.LatLngExpression[] => points.map((p) => [p.lat, p.lon]);

  // Lines are drawn for the selected stop only: the whole network at once is just noise.
  const busRoutes =
    lines && selected?.type === "bus"
      ? (selected.parada.lineas ?? []).flatMap((id) =>
        (busDetails[id]?.shapes ?? []).map((shape, i) => {
          const color = busLineasMap.get(id)?.color;
          return (
            <Polyline
              key={`bus-${id}-${i}`}
              positions={route(shape.points)}
              pathOptions={{ color: color ? `#${color}` : "#475569", weight: 4, opacity: 0.85 }}
            />
          );
        })
      )
      : null;

  const ctagrRoutes =
    lines && selected?.type === "ctagr" && ctagrDetail && ctagrFocus
      ? ctagrDetail.shapes
        .filter((shape) => ctagrFocus.sentido == null || shape.direction === ctagrFocus.sentido)
        .map((shape, i) => (
          <span key={`ctagr-route-${i}`}>
            <Polyline positions={route(shape.points)} pathOptions={{ color: "#ffffff", weight: 8, opacity: 0.95 }} />
            <Polyline positions={route(shape.points)} pathOptions={{ color: CTAGR_COLOR, weight: 5, opacity: 1 }} />
          </span>
        ))
      : null;

  const ctagrRouteStops =
    lines && selected?.type === "ctagr" && ctagrFocus
      ? ctagrStops.filter((s) => s.lat != null && s.lon != null && (s.lineas ?? []).includes(ctagrFocus.lineId))
      : [];

  const selectedPoint =
    selected && selected.parada.lat != null && selected.parada.lon != null
      ? ([selected.parada.lat, selected.parada.lon] as [number, number])
      : null;

  return (
    <>
      {metroVisible && lines && metroDetail?.shapes.map((shape, i) => (
        <Polyline key={`metro-${i}`} positions={route(shape.points)} pathOptions={{ color: METRO_COLOR, weight: 4, opacity: 0.8 }} />
      ))}
      {busRoutes}
      {ctagrRoutes}

      {busVisible.map((stop) => {
        const color = stop.lineas?.[0] ? busLineasMap.get(stop.lineas[0])?.color : undefined;
        const fill = color ? `#${color}` : "#64748b";
        return (
          <CircleMarker
            key={`bus-${stop.id}`}
            center={[stop.lat as number, stop.lon as number]}
            radius={5}
            pathOptions={{ color: "#ffffff", weight: 1.5, fillColor: fill, fillOpacity: 1 }}
            eventHandlers={{ click: () => onSelect({ type: "bus", parada: stop }) }}
          />
        );
      })}

      {ctagrVisible.map((stop) => (
        <Marker
          key={`ctagr-${stop.id}`}
          position={[stop.lat as number, stop.lon as number]}
          icon={ctagrIcon}
          eventHandlers={{ click: () => onSelect({ type: "ctagr", parada: stop }) }}
        />
      ))}

      {ctagrRouteStops.map((stop) => (
        <CircleMarker
          key={`ctagr-route-stop-${stop.id}`}
          center={[stop.lat as number, stop.lon as number]}
          radius={5}
          pathOptions={{ color: CTAGR_COLOR, fillColor: "#ffffff", fillOpacity: 1, weight: 3 }}
          interactive={false}
        />
      ))}

      {metroShown.map((stop) => (
        <CircleMarker
          key={`metro-${stop.id}`}
          center={[stop.lat as number, stop.lon as number]}
          radius={7}
          pathOptions={{ color: "#ffffff", weight: 2, fillColor: METRO_COLOR, fillOpacity: 1 }}
          eventHandlers={{ click: () => onSelect({ type: "metro", parada: stop }) }}
        />
      ))}

      {vehicles
        .filter((v) => v.lat != null && v.lon != null)
        .map((v, i) => (
          <Marker key={`veh-${v.linea}-${i}`} position={[v.lat as number, v.lon as number]} icon={vehicleIcon} interactive={false} />
        ))}

      {selectedPoint && (
        <CircleMarker
          center={selectedPoint}
          radius={13}
          pathOptions={{ color: "hsl(var(--foreground))", weight: 3, fill: false }}
          interactive={false}
        />
      )}

      {position && (
        <CircleMarker
          center={position}
          radius={8}
          pathOptions={{ color: "#ffffff", fillColor: "#3b82f6", fillOpacity: 1, weight: 3 }}
          interactive={false}
        />
      )}
    </>
  );
}

export function TransportMap() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { networks, lines, basemap, setNetworks, setLines, setBasemap } = useSettings();
  const places = usePlaces();

  const [busStops, setBusStops] = useState<ParadaBus[]>([]);
  const [metroStops, setMetroStops] = useState<ParadaMetro[]>([]);
  const [ctagrStops, setCtagrStops] = useState<ParadaCtagr[]>([]);
  const [busLineas, setBusLineas] = useState<LineaBus[]>([]);
  const [metroDetail, setMetroDetail] = useState<LineaMetroDetail | null>(null);
  const [busDetails, setBusDetails] = useState<Record<string, LineaBusDetail>>({});
  const [ctagrDetails, setCtagrDetails] = useState<Record<string, LineaBusDetail>>({});
  const [loading, setLoading] = useState(true);
  const [vehicles, setVehicles] = useState<VehiculoCtagr[]>([]);
  const [mode, setModeState] = useState<Mode>("bus");
  const [direccion, setDireccion] = useState<DireccionMetro>(DireccionMetro.Armilla);
  const [inverted, setInverted] = useState(false);

  const [selected, setSelected] = useState<SelectedStop | null>(null);
  const [ctagrFocus, setCtagrFocus] = useState<CtagrFocus>(null);
  const [view, setView] = useState<View | null>(null);
  const [position, setPosition] = useState<L.LatLng | null>(null);
  const [flyTarget, setFlyTarget] = useState<{ key: string; lat: number; lon: number } | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const setMapInstance = useCallback((map: L.Map) => {
    mapRef.current = map;
  }, []);
  const handledUrl = useRef<string | null>(null);
  const selectedStopRef = useRef<SelectedStop | null>(null);
  const direccionRef = useRef(direccion);
  direccionRef.current = direccion;
  selectedStopRef.current = selected;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlMode = params.get("mode");
    if (urlMode === "metro") setModeState("metro");
    else if (urlMode) setModeState("bus");
    else if (localStorage.getItem("movgr.mode") === "metro") setModeState("metro");
    const sentido = params.get("sentido");
    try {
      const stored = JSON.parse(localStorage.getItem("direccionMetro") ?? "null");
      if (sentido === DireccionMetro.Albolote || sentido === DireccionMetro.Armilla) setDireccion(sentido);
      else if (stored === DireccionMetro.Albolote || stored === DireccionMetro.Armilla) setDireccion(stored);
      setInverted(JSON.parse(localStorage.getItem("metroInvert") ?? "false") === true);
    } catch {
      // Unreadable stored preferences: keep the defaults.
    }
  }, []);

  const busLineasMap = useMemo(() => new Map(busLineas.map((l) => [l.id, l])), [busLineas]);
  const index = useMemo(() => buildIndex(busStops, metroStops, ctagrStops), [busStops, metroStops, ctagrStops]);

  useEffect(() => {
    let active = true;
    const done = () => active && setLoading(false);
    Promise.allSettled([
      cachedFetch("bus-paradas", getParadasBus, (v) => active && setBusStops(v)),
      cachedFetch("metro-paradas", getParadasMetro, (v) => active && setMetroStops(v)),
      cachedFetch("ctagr-paradas", getParadasCtagr, (v) => active && setCtagrStops(v)),
      cachedFetch("bus-lineas", getLineasBus, (v) => active && setBusLineas(v)),
      cachedFetch("metro-linea", getLineaMetroDetail, (v) => active && setMetroDetail(v)),
    ]).then(done);
    return () => {
      active = false;
    };
  }, []);

  const syncUrl = useCallback(
    (stop: SelectedStop | null, nextMode: Mode, sentido?: DireccionMetro) => {
      const params = new URLSearchParams();
      if (stop) {
        params.set("mode", stop.type);
        params.set("id", String(stop.parada.id));
        if (stop.type === "metro" && sentido) params.set("sentido", sentido);
      } else if (nextMode === "metro") {
        params.set("mode", "metro");
      }
      const query = params.toString();
      handledUrl.current = query;
      router.replace(query ? `/map?${query}` : "/map", { scroll: false });
    },
    [router]
  );

  const select = useCallback(
    (stop: SelectedStop, options: { fly?: boolean } = {}) => {
      setCtagrFocus(null);
      setVehicles([]);
      setSelected(stop);
      syncUrl(stop, stop.type === "metro" ? "metro" : "bus", direccionRef.current);
      if (stop.type !== "metro") places.addRecent({
        type: stop.type,
        id: String(stop.parada.id),
        nombre: stop.parada.nombre,
        detalle:
          stop.type === "bus"
            ? `Parada ${stop.parada.id}`
            : stop.type === "ctagr"
              ? `Consorcio · ${stop.parada.id}`
              : "Metro",
      });
      const { lat, lon } = stop.parada;
      if (options.fly && lat != null && lon != null) setFlyTarget({ key: `${selectedKey(stop)}@${Date.now()}`, lat, lon });
    },
    // `places.addRecent` is stable (useCallback with no deps).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [syncUrl, places.addRecent]
  );

  const close = useCallback(() => {
    setSelected(null);
    syncUrl(null, mode);
  }, [syncUrl, mode]);

  const changeMode = useCallback(
    (next: Mode) => {
      setModeState(next);
      localStorage.setItem("movgr.mode", next);
      setSelected(null);
      setVehicles([]);
      syncUrl(null, next);
    },
    [syncUrl]
  );

  const changeDireccion = useCallback(
    (next: DireccionMetro) => {
      setDireccion(next);
      localStorage.setItem("direccionMetro", JSON.stringify(next));
      const current = selectedStopRef.current;
      if (current?.type === "metro") syncUrl(current, "metro", next);
    },
    [syncUrl]
  );

  const toggleInverted = useCallback(() => {
    setInverted((value) => {
      localStorage.setItem("metroInvert", JSON.stringify(!value));
      return !value;
    });
  }, []);

  // Permalinks: /map?mode=bus|metro|ctagr&id=… (also what /bus, /metro and /ctagr redirect to).
  useEffect(() => {
    const id = searchParams.get("id");
    const mode = searchParams.get("mode");
    const query = searchParams.toString();
    if (!id || handledUrl.current === query) return;
    let stop: SelectedStop | undefined;
    if (mode === "ctagr" || mode === "bus-ctagr") {
      const parada = ctagrStops.find((s) => s.id === id);
      if (parada) stop = { type: "ctagr", parada };
    } else if (mode === "metro" || (!mode && metroStops.some((s) => s.id === id))) {
      const parada = metroStops.find((s) => s.id === id);
      if (parada) stop = { type: "metro", parada };
    } else {
      const parada = busStops.find((s) => s.id === Number(id));
      if (parada) stop = { type: "bus", parada };
    }
    if (!stop) return;
    handledUrl.current = query;
    if (stop.type === "ctagr" && networks === "urban") setNetworks("both");
    if (stop.type === "bus" && networks === "consorcio") setNetworks("both");
    setModeState(stop.type === "metro" ? "metro" : "bus");
    select(stop, { fly: true });
    // The URL is read again only when a list of stops arrives or the link itself changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busStops, metroStops, ctagrStops, searchParams]);

  // Lines of the selected urban stop and the focused Consorcio line are fetched when needed.
  useEffect(() => {
    if (selected?.type !== "bus") return;
    for (const id of selected.parada.lineas ?? []) {
      if (busDetails[id]) continue;
      getLineaBusDetail(id)
        .then((detail) => setBusDetails((current) => ({ ...current, [id]: detail })))
        .catch(() => undefined);
    }
  }, [selected, busDetails]);

  useEffect(() => {
    if (!ctagrFocus || ctagrDetails[ctagrFocus.lineId]) return;
    const id = ctagrFocus.lineId;
    getLineaCtagrDetail(id)
      .then((detail) => detail && setCtagrDetails((current) => ({ ...current, [id]: detail })))
      .catch(() => undefined);
  }, [ctagrFocus, ctagrDetails]);

  const locate = useCallback(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const latlng = L.latLng(pos.coords.latitude, pos.coords.longitude);
        setPosition(latlng);
        mapRef.current?.setView(latlng, 16);
      },
      () => undefined,
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, []);

  // With location already allowed, the nearby stops are ready without asking again; the map stays where the link put it.
  useEffect(() => {
    navigator.permissions?.query({ name: "geolocation" }).then((status) => {
      if (status.state !== "granted") return;
      navigator.geolocation.getCurrentPosition((pos) => {
        const latlng = L.latLng(pos.coords.latitude, pos.coords.longitude);
        setPosition(latlng);
        if (!new URLSearchParams(window.location.search).get("id")) mapRef.current?.setView(latlng, 16);
      });
    });
  }, []);

  const pickItem = useCallback((item: StopItem) => select(item.stop, { fly: true }), [select]);
  const pickRef = useCallback(
    (ref: StopRef) => {
      const found = index.find((i) => stopKey(i.type, i.id) === stopKey(ref.type, ref.id));
      if (found) select(found.stop, { fly: true });
    },
    [index, select]
  );

  const busFavorites = useMemo(() => places.favorites.filter((f) => f.type !== "metro"), [places.favorites]);
  const busRecents = useMemo(() => places.recents.filter((r) => r.type !== "metro"), [places.recents]);

  const selectedRef = selected ? { type: selected.type, id: String(selected.parada.id) } : null;
  const toggleFavorite = () => {
    if (!selected || !selectedRef) return;
    places.toggleFavorite({
      ...selectedRef,
      nombre: selected.parada.nombre,
      detalle:
        selected.type === "bus"
          ? `Parada ${selected.parada.id}`
          : selected.type === "ctagr"
            ? `Consorcio · ${selected.parada.id}`
            : "Metro",
    });
  };

  return (
    <div className="relative h-[100dvh] w-full">
      <MapContainer center={GRANADA_CENTER} zoom={14} className="z-0 h-full w-full" zoomControl={false} preferCanvas>
        <BasemapTiles basemap={basemap} />
        <MapRef onMap={setMapInstance} />
        <ViewWatcher onView={setView} />
        <FlyToStop target={flyTarget} />
        <Layers
          view={view}
          busStops={busStops}
          metroStops={metroStops}
          ctagrStops={ctagrStops}
          busLineasMap={busLineasMap}
          networks={networks}
          mode={mode}
          lines={lines}
          selected={selected}
          busDetails={busDetails}
          metroDetail={metroDetail}
          ctagrDetail={ctagrFocus ? (ctagrDetails[ctagrFocus.lineId] ?? null) : null}
          ctagrFocus={ctagrFocus}
          vehicles={selected?.type === "ctagr" ? vehicles : []}
          position={position}
          onSelect={(stop) => select(stop)}
        />
      </MapContainer>

      <SearchPanel
        index={index}
        loading={loading}
        networks={networks}
        mode={mode}
        onMode={changeMode}
        lines={lines}
        onNetworks={(value) => {
          setNetworks(value);
          if ((selected?.type === "ctagr" && value === "urban") || (selected?.type === "bus" && value === "consorcio")) close();
        }}
        onLines={setLines}
        favorites={busFavorites}
        recents={busRecents}
        onClearRecents={places.clearRecents}
        position={position ? { lat: position.lat, lon: position.lng } : null}
        onLocate={locate}
        onPick={pickItem}
        onPickRef={pickRef}
      />

      <div
        className={`absolute right-3 z-[800] flex flex-col gap-2 ${mode === "metro" ? "bottom-[calc(58dvh+12px)] md:bottom-6" : selected ? "bottom-[calc(52dvh+12px)] md:bottom-6" : "bottom-6"}`}
      >
        <div className="hidden flex-col overflow-hidden rounded-lg border bg-background shadow-sm md:flex">
          <Button variant="ghost" size="icon" className="rounded-none" onClick={() => mapRef.current?.zoomIn()} aria-label="Acercar">
            <PlusIcon className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" className="rounded-none border-t" onClick={() => mapRef.current?.zoomOut()} aria-label="Alejar">
            <MinusIcon className="h-4 w-4" />
          </Button>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="icon" className="bg-background shadow-sm" aria-label="Estilo del mapa">
              <LayersIcon className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side="left" className="z-[1100] w-48">
            <DropdownMenuLabel>Estilo del mapa</DropdownMenuLabel>
            <DropdownMenuRadioGroup value={basemap} onValueChange={(v) => setBasemap(v as Basemap)}>
              <DropdownMenuRadioItem value="auto">Mapa (según el tema)</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="streets">Calles</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="satellite">Satélite</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="terrain">Relieve</DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
        <Button variant="outline" size="icon" className="bg-background shadow-sm" onClick={locate} aria-label="Mi ubicación">
          <LocateFixedIcon className="h-4 w-4" />
        </Button>
      </div>

      {mode === "bus" && view && view.zoom < MIN_STOP_ZOOM && (
        <div className="pointer-events-none absolute bottom-6 left-1/2 z-[800] -translate-x-1/2 rounded-full border bg-background px-3 py-1.5 text-xs text-muted-foreground shadow-sm">
          Acerca el mapa para ver las paradas
        </div>
      )}

      {mode === "metro" && (
        <div className="absolute inset-x-0 bottom-0 z-[900] md:inset-x-auto md:bottom-auto md:left-3 md:top-[64px] md:w-[380px]">
          <MetroPanel
            selectedId={selected?.type === "metro" ? selected.parada.id : null}
            direccion={direccion}
            inverted={inverted}
            onSelect={(id) => {
              const parada = metroStops.find((m) => m.id === id);
              if (parada) select({ type: "metro", parada }, { fly: true });
            }}
            onDireccion={changeDireccion}
            onInvert={toggleInverted}
          />
        </div>
      )}

      <StopPanel
        stop={mode === "bus" ? selected : null}
        busLineasMap={busLineasMap}
        favorite={selectedRef ? places.isFavorite(selectedRef.type, selectedRef.id) : false}
        onFavorite={toggleFavorite}
        onClose={close}
        ctagrFocus={ctagrFocus}
        onCtagrFocus={setCtagrFocus}
        onVehicles={setVehicles}
      />
    </div>
  );
}
