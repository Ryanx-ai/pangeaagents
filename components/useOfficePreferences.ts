"use client";
import { useCallback, useEffect, useState } from "react";
import type { Outfit } from "./Sprite";
type Preferences = {
  lighting: "day" | "night";
  paused: boolean;
  managerOutfit: Outfit;
};
const key = "pangea-office-preferences";
const initial: Preferences = {
  lighting: "night",
  paused: false,
  managerOutfit: "manager",
};
function read(): Preferences {
  const raw = localStorage.getItem(key);
  if (!raw) return initial;
  const p = JSON.parse(raw);
  if (
    !p ||
    !["day", "night"].includes(p.lighting) ||
    typeof p.paused !== "boolean" ||
    !["manager", "casual", "creative"].includes(p.managerOutfit)
  )
    throw new Error("Saved office settings could not be read. They were kept.");
  return p;
}
export default function useOfficePreferences() {
  const [preferences, setPreferences] = useState(initial),
    [error, setError] = useState("");
  const refresh = useCallback(() => {
    try {
      setPreferences(read());
      setError("");
    } catch {
      setError("Saved office settings could not be read. They were kept.");
    }
  }, []);
  useEffect(() => {
    refresh();
    const sync = (e: StorageEvent) => {
      if (e.key === key || e.key === null) refresh();
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [refresh]);
  async function update(change: Partial<Preferences>) {
    try {
      if (!navigator.locks) throw new Error();
      await navigator.locks.request(key, () => {
        const next = { ...read(), ...change };
        localStorage.setItem(key, JSON.stringify(next));
        setPreferences(next);
        setError("");
      });
      return true;
    } catch {
      setError(
        "Office settings could not be saved. Previous settings were kept.",
      );
      return false;
    }
  }
  return { preferences, update, error, refresh };
}
