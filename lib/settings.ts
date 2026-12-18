"use client";

import { useCallback, useEffect, useState } from "react";

import { Networks } from "@/lib/stops";

const NETWORKS_KEY = "movgr.busNetworks";
const LINES_KEY = "movgr.ctagrLines";
const METRO_KEY = "movgr.metro";

export function useSettings() {
  const [networks, setNetworksState] = useState<Networks>("both");
  const [lines, setLinesState] = useState(true);
  const [metro, setMetroState] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem(NETWORKS_KEY);
    if (stored === "both" || stored === "urban" || stored === "consorcio") setNetworksState(stored);
    setLinesState(localStorage.getItem(LINES_KEY) !== "off");
    setMetroState(localStorage.getItem(METRO_KEY) !== "off");
  }, []);

  const setNetworks = useCallback((value: Networks) => {
    setNetworksState(value);
    localStorage.setItem(NETWORKS_KEY, value);
  }, []);
  const setLines = useCallback((value: boolean) => {
    setLinesState(value);
    localStorage.setItem(LINES_KEY, value ? "on" : "off");
  }, []);
  const setMetro = useCallback((value: boolean) => {
    setMetroState(value);
    localStorage.setItem(METRO_KEY, value ? "on" : "off");
  }, []);

  return { networks, lines, metro, setNetworks, setLines, setMetro };
}
