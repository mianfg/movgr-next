"use client";

import { useCallback, useEffect, useState } from "react";

import { StopRef, stopKey } from "@/lib/stops";

const FAVORITES_KEY = "movgr.favorites";
const RECENTS_KEY = "movgr.recents";
const MIGRATED_KEY = "movgr.migrated";
const MAX_RECENTS = 8;

function read(key: string): StopRef[] {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as StopRef[]) : [];
  } catch {
    return [];
  }
}

function write(key: string, value: StopRef[]) {
  localStorage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new Event("movgr:places"));
}

/** The previous web version kept one bus stop, one metro stop and a list of favourite bus stops. */
function migrateLegacy() {
  if (localStorage.getItem(MIGRATED_KEY)) return;
  localStorage.setItem(MIGRATED_KEY, "1");
  try {
    const favorites = read(FAVORITES_KEY);
    const legacyFavorites = JSON.parse(localStorage.getItem("favoriteParadasBus") ?? "[]") as {
      id: number;
      nombre: string;
    }[];
    for (const p of legacyFavorites) {
      if (!favorites.some((f) => f.type === "bus" && f.id === String(p.id))) {
        favorites.push({ type: "bus", id: String(p.id), nombre: p.nombre, detalle: `Parada ${p.id}` });
      }
    }
    if (legacyFavorites.length > 0) write(FAVORITES_KEY, favorites);

    const recents = read(RECENTS_KEY);
    const legacyBus = JSON.parse(localStorage.getItem("paradaBus") ?? "null") as { id: number; nombre: string } | null;
    if (legacyBus) recents.push({ type: "bus", id: String(legacyBus.id), nombre: legacyBus.nombre, detalle: `Parada ${legacyBus.id}` });
    const legacyMetro = JSON.parse(localStorage.getItem("paradaMetro") ?? "null") as { id: string; nombre: string } | null;
    if (legacyMetro) recents.push({ type: "metro", id: legacyMetro.id, nombre: legacyMetro.nombre, detalle: "Metro" });
    if (legacyBus || legacyMetro) write(RECENTS_KEY, recents);
  } catch {
    // Old data that cannot be read is simply dropped.
  }
}

export function usePlaces() {
  const [favorites, setFavorites] = useState<StopRef[]>([]);
  const [recents, setRecents] = useState<StopRef[]>([]);

  useEffect(() => {
    migrateLegacy();
    const refresh = () => {
      setFavorites(read(FAVORITES_KEY));
      setRecents(read(RECENTS_KEY));
    };
    refresh();
    window.addEventListener("movgr:places", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("movgr:places", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  const isFavorite = useCallback(
    (type: StopRef["type"], id: string) => favorites.some((f) => stopKey(f.type, f.id) === stopKey(type, id)),
    [favorites]
  );

  const toggleFavorite = useCallback((ref: StopRef) => {
    const current = read(FAVORITES_KEY);
    const key = stopKey(ref.type, ref.id);
    const exists = current.some((f) => stopKey(f.type, f.id) === key);
    write(FAVORITES_KEY, exists ? current.filter((f) => stopKey(f.type, f.id) !== key) : [...current, ref]);
    return !exists;
  }, []);

  const addRecent = useCallback((ref: StopRef) => {
    const key = stopKey(ref.type, ref.id);
    const next = [ref, ...read(RECENTS_KEY).filter((r) => stopKey(r.type, r.id) !== key)].slice(0, MAX_RECENTS);
    write(RECENTS_KEY, next);
  }, []);

  const removeRecent = useCallback((ref: StopRef) => {
    const key = stopKey(ref.type, ref.id);
    write(RECENTS_KEY, read(RECENTS_KEY).filter((r) => stopKey(r.type, r.id) !== key));
  }, []);

  const clearRecents = useCallback(() => write(RECENTS_KEY, []), []);

  return { favorites, recents, isFavorite, toggleFavorite, addRecent, removeRecent, clearRecents };
}
