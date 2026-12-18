"use client";

import "leaflet/dist/leaflet.css";

import L from "leaflet";
import { useTheme } from "next-themes";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CircleMarker, MapContainer, Marker, Polyline, TileLayer, useMap, useMapEvents } from "react-leaflet";

import { Button } from "@/components/ui/button";
import { ParadaBus, LineaBus } from "@/interfaces/bus";
import { ParadaMetro } from "@/interfaces/metro";
import { ParadaCtagr } from "@/interfaces/ctagr";
import { getLineaCtagrDetail, getParadasCtagr } from "@/lib/ctagr";
import { CtagrFocus } from "@/components/ctagr/CtagrArrivals";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { LineaBusDetail, LineaMetroDetail } from "@/interfaces/map";
import { getParadasBus, getLineasBus, getLineaBusDetail } from "@/lib/bus";
import { getParadasMetro, getLineaMetroDetail } from "@/lib/metro";
import { ArrowLeftIcon, BusFrontIcon, ChevronDownIcon, LocateIcon, RouteIcon, TramFrontIcon } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";

import { Share } from "@/components/common/Share";
import { StopDrawer } from "./StopDrawer";

const GRANADA_CENTER: L.LatLngExpression = [37.176, -3.599];
// CARTO's free basemaps now answer "API key required", so the map uses OpenStreetMap's tiles. There is no dark
// variant: in dark mode the same tiles are inverted with a CSS filter (see globals.css, .movgr-dark-tiles).
const TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const TILE_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
const METRO_COLOR = "#e11d48";

type SelectedStop =
  | { type: "bus"; parada: ParadaBus }
  | { type: "metro"; parada: ParadaMetro }
  | { type: "ctagr"; parada: ParadaCtagr }
  | null;

type Networks = "both" | "urban" | "consorcio";
const CTAGR_COLOR = "#15803d";
const NETWORKS_KEY = "movgr.busNetworks";
const CTAGR_LINES_KEY = "movgr.ctagrLines";

// Consorcio stops are rounded squares (urban ones are circles): shape tells the networks apart.
const ctagrIcon = L.divIcon({
  className: "",
  html: `<div style="width:13px;height:13px;border-radius:4px;background:${CTAGR_COLOR};border:2px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.25)"></div>`,
  iconSize: [13, 13],
  iconAnchor: [6.5, 6.5],
});

function NetworkMarks({ networks }: { networks: Networks }) {
  return (
    <span className="flex items-center gap-1">
      {networks !== "consorcio" && (
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-700">
          <BusFrontIcon className="h-3 w-3 text-white" />
        </span>
      )}
      {networks !== "urban" && (
        <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[#15803d]">
          <BusFrontIcon className="h-3 w-3 text-white" />
        </span>
      )}
    </span>
  );
}

function ThemeAwareTiles() {
  const { resolvedTheme } = useTheme();
  return (
    <TileLayer
      attribution={TILE_ATTRIBUTION}
      url={TILES}
      maxZoom={19}
      className={resolvedTheme === "dark" ? "movgr-dark-tiles" : ""}
    />
  );
}

function LocationMarker() {
  const [position, setPosition] = useState<L.LatLng | null>(null);
  const map = useMap();

  const locate = useCallback(() => {
    map.locate({ setView: true, maxZoom: 16 });
  }, [map]);

  useMapEvents({
    locationfound(e) {
      setPosition(e.latlng);
    },
  });

  useEffect(() => {
    const btn = document.getElementById("locate-btn");
    if (btn) {
      const handler = () => locate();
      btn.addEventListener("click", handler);
      return () => btn.removeEventListener("click", handler);
    }
  }, [locate]);

  if (!position) return null;

  return (
    <CircleMarker
      center={position}
      radius={8}
      pathOptions={{ color: "#3b82f6", fillColor: "#3b82f6", fillOpacity: 1, weight: 3 }}
    />
  );
}

/** Centres the map on the selected stop (needed for permalinks, which open straight on a stop). */
function FocusSelected({ stop }: { stop: SelectedStop }) {
  const map = useMap();
  const lat = stop?.parada.lat;
  const lon = stop?.parada.lon;
  const key = stop ? `${stop.type}-${stop.parada.id}` : null;
  useEffect(() => {
    if (key && lat != null && lon != null) {
      map.setView([lat, lon], Math.max(map.getZoom(), 15), { animate: false });
      // The stop drawer covers the lower part of the screen: lift the stop into the visible upper part.
      map.panBy([0, Math.round(map.getSize().y * 0.22)], { animate: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return null;
}

type TransportMapInnerProps = {
  busStops: ParadaBus[];
  metroStops: ParadaMetro[];
  busLineDetails: LineaBusDetail[];
  metroLineDetail: LineaMetroDetail | null;
  busLineasMap: Map<string, LineaBus>;
  ctagrStops: ParadaCtagr[];
  ctagrFocusDetail: LineaBusDetail | null;
  ctagrFocus: CtagrFocus;
  selectedCtagr: ParadaCtagr | null;
  onStopClick: (stop: SelectedStop) => void;
  showBusStops: boolean;
  showMetroStops: boolean;
  showCtagrStops: boolean;
  showCtagrLines: boolean;
  showLines: boolean;
};

function TransportMapInner({
  busStops,
  metroStops,
  busLineDetails,
  metroLineDetail,
  busLineasMap,
  ctagrStops,
  ctagrFocusDetail,
  ctagrFocus,
  selectedCtagr,
  onStopClick,
  showBusStops,
  showMetroStops,
  showCtagrStops,
  showCtagrLines,
  showLines,
}: TransportMapInnerProps) {
  const busPolylines = useMemo(() => {
    if (!showLines) return null;
    return busLineDetails.flatMap((line) =>
      line.shapes.map((shape, i) => {
        const positions: L.LatLngExpression[] = shape.points.map((p) => [p.lat, p.lon]);
        return (
          <Polyline
            key={`bus-${line.id}-${i}`}
            positions={positions}
            pathOptions={{
              color: line.color ? `#${line.color}` : "#6b7280",
              weight: 3,
              opacity: 0.7,
            }}
          />
        );
      })
    );
  }, [busLineDetails, showLines]);

  const metroPolylines = useMemo(() => {
    if (!showLines || !metroLineDetail) return null;
    return metroLineDetail.shapes.map((shape, i) => {
      const positions: L.LatLngExpression[] = shape.points.map((p) => [p.lat, p.lon]);
      return (
        <Polyline
          key={`metro-${i}`}
          positions={positions}
          pathOptions={{ color: METRO_COLOR, weight: 4, opacity: 0.8 }}
        />
      );
    });
  }, [metroLineDetail, showLines]);

  // One Consorcio line at a time, like a transit diagram: a thick line with a dot at each of its stops.
  const ctagrRoute = useMemo(() => {
    if (!showCtagrLines || !selectedCtagr || !ctagrFocusDetail) return null;
    return ctagrFocusDetail.shapes
      .filter((shape) => ctagrFocus?.sentido == null || shape.direction === ctagrFocus.sentido)
      .map((shape, i) => {
        const positions: L.LatLngExpression[] = shape.points.map((p) => [p.lat, p.lon]);
        return (
          <span key={`ctagr-route-${i}`}>
            <Polyline positions={positions} pathOptions={{ color: "#ffffff", weight: 8, opacity: 0.95 }} />
            <Polyline positions={positions} pathOptions={{ color: CTAGR_COLOR, weight: 5, opacity: 1 }} />
          </span>
        );
      });
  }, [showCtagrLines, selectedCtagr, ctagrFocusDetail, ctagrFocus]);

  const ctagrRouteStops = useMemo(() => {
    if (!showCtagrLines || !selectedCtagr || !ctagrFocus) return [];
    return ctagrStops.filter((stop) => stop.lat != null && stop.lon != null && (stop.lineas ?? []).includes(ctagrFocus.lineId));
  }, [showCtagrLines, selectedCtagr, ctagrFocus, ctagrStops]);

  return (
    <>
      <ThemeAwareTiles />
      <LocationMarker />

      {ctagrRoute}

      {showLines && busPolylines}
      {showLines && metroPolylines}

      {showBusStops &&
        busStops.map((stop) => {
          if (stop.lat == null || stop.lon == null) return null;
          const lineIds = stop.lineas || [];
          const firstLine = lineIds.length > 0 ? busLineasMap.get(lineIds[0]) : undefined;
          const color = firstLine?.color ? `#${firstLine.color}` : "#6b7280";
          return (
            <CircleMarker
              key={`bus-${stop.id}`}
              center={[stop.lat, stop.lon]}
              radius={5}
              pathOptions={{ color, fillColor: color, fillOpacity: 0.8, weight: 1 }}
              eventHandlers={{
                click: () => onStopClick({ type: "bus", parada: stop }),
              }}
            />
          );
        })}

      {showCtagrStops &&
        ctagrStops.map((stop) => {
          if (stop.lat == null || stop.lon == null) return null;
          return (
            <Marker
              key={`ctagr-${stop.id}`}
              position={[stop.lat, stop.lon]}
              icon={ctagrIcon}
              eventHandlers={{ click: () => onStopClick({ type: "ctagr", parada: stop }) }}
            />
          );
        })}

      {ctagrRouteStops.map((stop) => (
        <CircleMarker
          key={`ctagr-route-stop-${stop.id}`}
          center={[stop.lat as number, stop.lon as number]}
          radius={5}
          pathOptions={{ color: CTAGR_COLOR, fillColor: "#ffffff", fillOpacity: 1, weight: 3 }}
          interactive={false}
        />
      ))}

      {showMetroStops &&
        metroStops.map((stop) => {
          if (stop.lat == null || stop.lon == null) return null;
          return (
            <CircleMarker
              key={`metro-${stop.id}`}
              center={[stop.lat, stop.lon]}
              radius={7}
              pathOptions={{
                color: METRO_COLOR,
                fillColor: METRO_COLOR,
                fillOpacity: 0.9,
                weight: 2,
              }}
              eventHandlers={{
                click: () => onStopClick({ type: "metro", parada: stop }),
              }}
            />
          );
        })}
    </>
  );
}

export function TransportMap() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [busStops, setBusStops] = useState<ParadaBus[]>([]);
  const [metroStops, setMetroStops] = useState<ParadaMetro[]>([]);
  const [busLineas, setBusLineas] = useState<LineaBus[]>([]);
  const [busLineDetails, setBusLineDetails] = useState<LineaBusDetail[]>([]);
  const [metroLineDetail, setMetroLineDetail] = useState<LineaMetroDetail | null>(null);
  const [selectedStop, setSelectedStop] = useState<SelectedStop>(null);
  const [ctagrStops, setCtagrStops] = useState<ParadaCtagr[]>([]);
  const [networks, setNetworks] = useState<Networks>("both");
  const [showCtagrLines, setShowCtagrLines] = useState(true);
  const [ctagrFocus, setCtagrFocus] = useState<CtagrFocus>(null);
  const [ctagrDetails, setCtagrDetails] = useState<Record<string, LineaBusDetail>>({});
  const [showMetroStops, setShowMetroStops] = useState(true);
  const [showLines, setShowLines] = useState(true);
  const showBusStops = networks !== "consorcio";
  const showCtagrStops = networks !== "urban";

  useEffect(() => {
    const stored = localStorage.getItem(NETWORKS_KEY);
    if (stored === "both" || stored === "urban" || stored === "consorcio") setNetworks(stored);
    setShowCtagrLines(localStorage.getItem(CTAGR_LINES_KEY) !== "off");
  }, []);

  const changeNetworks = (value: string) => {
    const next = value as Networks;
    setNetworks(next);
    localStorage.setItem(NETWORKS_KEY, next);
    // A selected stop of a hidden network would be left floating: close it.
    setSelectedStop((current) => {
      if (current?.type === "ctagr" && next === "urban") return null;
      if (current?.type === "bus" && next === "consorcio") return null;
      return current;
    });
  };

  const changeCtagrLines = (value: boolean) => {
    setShowCtagrLines(value);
    localStorage.setItem(CTAGR_LINES_KEY, value ? "on" : "off");
  };

  const busLineasMap = useMemo(() => {
    const m = new Map<string, LineaBus>();
    busLineas.forEach((l) => m.set(l.id, l));
    return m;
  }, [busLineas]);

  useEffect(() => {
    getParadasCtagr().then(setCtagrStops).catch(() => undefined);
    Promise.all([getParadasBus(), getParadasMetro(), getLineasBus(), getLineaMetroDetail()])
      .then(([bs, ms, bl, ml]) => {
        setBusStops(bs);
        setMetroStops(ms);
        setBusLineas(bl);
        setMetroLineDetail(ml);

        Promise.all(bl.map((l) => getLineaBusDetail(l.id).catch(() => null)))
          .then((details) => {
            setBusLineDetails(details.filter((d): d is LineaBusDetail => d !== null));
          });
      });
  }, []);

  useEffect(() => {
    const id = searchParams.get("id");
    if (!id) return;
    const mode = searchParams.get("mode");
    if (mode === "ctagr" || mode === "bus-ctagr") {
      const stop = ctagrStops.find((s) => s.id === id);
      if (stop) {
        setNetworks((current) => (current === "urban" ? "both" : current));
        setSelectedStop({ type: "ctagr", parada: stop });
      }
      return;
    }
    if (mode === "metro" || (!mode && metroStops.some((s) => s.id === id))) {
      const stop = metroStops.find((s) => s.id === id);
      if (stop) setSelectedStop({ type: "metro", parada: stop });
      return;
    }
    const numericId = Number(id);
    const stop = busStops.find((s) => s.id === numericId);
    if (stop) setSelectedStop({ type: "bus", parada: stop });
  }, [busStops, metroStops, ctagrStops, searchParams]);

  const syncUrl = useCallback((stop: SelectedStop) => {
    const params = new URLSearchParams();
    if (stop?.type === "bus") {
      params.set("mode", "bus");
      params.set("id", String(stop.parada.id));
    } else if (stop?.type === "metro") {
      params.set("mode", "metro");
      params.set("id", stop.parada.id);
    } else if (stop?.type === "ctagr") {
      params.set("mode", "ctagr");
      params.set("id", stop.parada.id);
    }
    const query = params.toString();
    router.replace(query ? `/map?${query}` : "/map", { scroll: false });
  }, [router]);

  useEffect(() => {
    if (!ctagrFocus || ctagrDetails[ctagrFocus.lineId]) return;
    const lineId = ctagrFocus.lineId;
    getLineaCtagrDetail(lineId)
      .then((detail) => detail && setCtagrDetails((current) => ({ ...current, [lineId]: detail })))
      .catch(() => undefined);
  }, [ctagrFocus, ctagrDetails]);

  const handleStopClick = useCallback((stop: SelectedStop) => {
    setCtagrFocus(null);
    setSelectedStop(stop);
    syncUrl(stop);
  }, [syncUrl]);

  return (
    <div className="h-[100dvh] w-full relative">
      <MapContainer
        center={GRANADA_CENTER}
        zoom={14}
        className="h-full w-full z-0"
        zoomControl={false}
      >
        <TransportMapInner
          busStops={busStops}
          metroStops={metroStops}
          busLineDetails={busLineDetails}
          metroLineDetail={metroLineDetail}
          busLineasMap={busLineasMap}
          ctagrStops={ctagrStops}
          ctagrFocusDetail={ctagrFocus ? ctagrDetails[ctagrFocus.lineId] ?? null : null}
          ctagrFocus={ctagrFocus}
          selectedCtagr={selectedStop?.type === "ctagr" ? selectedStop.parada : null}
          onStopClick={handleStopClick}
          showBusStops={showBusStops}
          showMetroStops={showMetroStops}
          showCtagrStops={showCtagrStops}
          showCtagrLines={showCtagrLines}
          showLines={showLines}
        />
        <FocusSelected stop={selectedStop} />
      </MapContainer>

      {/* Floating controls */}
      <div className="absolute top-4 left-4 z-[1000]">
        <Button
          variant="outline"
          size="icon"
          className="bg-background/90 backdrop-blur-sm shadow-md"
          onClick={() => router.push("/bus")}
        >
          <ArrowLeftIcon className="h-4 w-4" />
        </Button>
      </div>

      <div className="absolute top-4 right-4 z-[1000] flex flex-col gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              className="h-9 gap-1.5 bg-background/90 px-2.5 shadow-md backdrop-blur-sm"
              title="Redes de bus"
              aria-label="Redes de bus"
            >
              <NetworkMarks networks={networks} />
              <ChevronDownIcon className="h-3.5 w-3.5 text-muted-foreground" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="z-[1100] w-60">
            <DropdownMenuLabel>Redes de bus</DropdownMenuLabel>
            <DropdownMenuRadioGroup value={networks} onValueChange={changeNetworks}>
              <DropdownMenuRadioItem value="both">Urbano y Consorcio</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="urban">Solo urbano</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="consorcio">Solo Consorcio</DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
            {networks !== "urban" && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuCheckboxItem checked={showCtagrLines} onCheckedChange={changeCtagrLines}>
                  Dibujar recorrido de las líneas
                </DropdownMenuCheckboxItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
        <Button
          variant={showMetroStops ? "default" : "outline"}
          size="icon"
          className="bg-background/90 backdrop-blur-sm shadow-md"
          onClick={() => setShowMetroStops(!showMetroStops)}
          title="Metro stops"
        >
          <TramFrontIcon className="h-4 w-4" />
        </Button>
        <Button
          variant={showLines ? "default" : "outline"}
          size="icon"
          className="bg-background/90 backdrop-blur-sm shadow-md"
          onClick={() => setShowLines(!showLines)}
          title="Route lines"
        >
          <RouteIcon className="h-4 w-4" />
        </Button>
      </div>

      <div className="absolute bottom-6 left-4 z-[1000]">
        <Share compact />
      </div>

      <div className="absolute bottom-6 right-4 z-[1000]">
        <Button
          id="locate-btn"
          variant="outline"
          size="icon"
          className="bg-background/90 backdrop-blur-sm shadow-md"
          title="Mi ubicación"
        >
          <LocateIcon className="h-4 w-4" />
        </Button>
      </div>

      <StopDrawer
        selectedStop={selectedStop}
        onClose={() => {
          setSelectedStop(null);
          syncUrl(null);
        }}
        busLineasMap={busLineasMap}
        ctagrFocus={ctagrFocus}
        onCtagrFocus={setCtagrFocus}
      />
    </div>
  );
}
