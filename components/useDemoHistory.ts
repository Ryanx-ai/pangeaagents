"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  EMPTY_STATE,
  readDemoState,
  mutateDemoState,
  maintainHistory,
  archiveTasks,
  ARCHIVE_RETENTION_MS,
  DEMO_STORAGE_KEY,
  resetDemoState,
  type DemoSnapshot,
  type DemoState,
} from "../lib/demo-history";

export default function useDemoHistory() {
  const [state, setState] = useState<DemoState>(EMPTY_STATE),
    [loaded, setLoaded] = useState(false),
    [error, setError] = useState(""),
    [pending, setPending] = useState(0);
  const alive = useRef(false);
  const refresh = useCallback(() => {
    try {
      const next = readDemoState(window.localStorage);
      setState(next);
      setLoaded(true);
      setError("");
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "History could not be read. Existing data was kept.",
      );
      setLoaded(false);
    }
  }, []);
  useEffect(() => {
    alive.current = true;
    refresh();
    const changed = (e: StorageEvent) => {
      if (e.key === DEMO_STORAGE_KEY || e.key === null) refresh();
    };
    const visible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    window.addEventListener("storage", changed);
    window.addEventListener("pageshow", refresh);
    document.addEventListener("visibilitychange", visible);
    return () => {
      alive.current = false;
      window.removeEventListener("storage", changed);
      window.removeEventListener("pageshow", refresh);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [refresh]);
  const transact = useCallback(
    async (reducer: (state: DemoState) => DemoState) => {
      setPending((n) => n + 1);
      try {
        if (!navigator.locks)
          throw new Error(
            "This browser cannot safely save shared history. Use a current browser. Existing history was kept.",
          );
        await navigator.locks.request("pangea-demo-history", () => {
          const next = mutateDemoState(window.localStorage, reducer);
          if (alive.current) {
            setState(next);
            setLoaded(true);
            setError("");
          }
        });
        return true;
      } catch (e) {
        if (alive.current)
          setError(
            e instanceof Error
              ? e.message
              : "Changes could not be saved. Existing history was kept.",
          );
        return false;
      } finally {
        if (alive.current) setPending((n) => n - 1);
      }
    },
    [],
  );
  const resetConfirmed = useCallback(async (snapshot: DemoSnapshot) => {
    setPending((n) => n + 1);
    try {
      if (!navigator.locks)
        throw new Error(
          "This browser cannot safely reset shared history. Use a current browser. Existing history was kept.",
        );
      await navigator.locks.request("pangea-demo-history", () => {
        const next = resetDemoState(window.localStorage, snapshot);
        if (alive.current) {
          setState(next);
          setLoaded(true);
          setError("");
        }
      });
      return true;
    } catch (e) {
      if (alive.current)
        setError(
          e instanceof Error
            ? e.message
            : "The demo could not be reset. Existing data was kept.",
        );
      return false;
    } finally {
      if (alive.current) setPending((n) => n - 1);
    }
  }, []);
  useEffect(() => {
    if (!loaded || error) return;
    const times = [
      ...state.tasks
        .filter((t) => t.status === "running")
        .map((t) => t.readyAt),
      ...archiveTasks(state)
        .filter((t) => t.status === "ready" && t.doneAt !== null)
        .map((t) => t.createdAt + ARCHIVE_RETENTION_MS),
    ];
    if (!times.length) return;
    const timer = setTimeout(
      () => {
        void transact((latest) => maintainHistory(latest, Date.now()));
      },
      Math.min(2147483647, Math.max(0, Math.min(...times) - Date.now())),
    );
    return () => clearTimeout(timer);
  }, [state, loaded, error, transact]);
  return {
    state,
    loaded,
    error,
    busy: pending > 0,
    transact,
    refresh,
    resetConfirmed,
  };
}
