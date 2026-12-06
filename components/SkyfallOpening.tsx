"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import styles from "./PublicLanding.module.css";

export default function SkyfallOpening({ reduced, onFinish }: { reduced: boolean; onFinish: () => void }) {
  const [phase, setPhase] = useState("waiting");
  const current = useRef("waiting");
  const input = useRef({ last: 0, touch: false, keys: new Set<string>() });
  const dialog = useRef<HTMLDivElement>(null);
  const skip = useRef<HTMLButtonElement>(null);
  const reveal = useCallback(() => {
    if (current.current !== "waiting") return;
    current.current = "opening";
    setPhase("opening");
    dialog.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const previous = [root.style.overflow, document.body.style.overflow];
    root.style.overflow = document.body.style.overflow = "hidden";
    window.scrollTo({ top: 0, behavior: "instant" });
    dialog.current?.focus({ preventScroll: true });
    let touchY: number | null = null;
    const record = () => { input.current.last = performance.now(); };
    const wheel = (e: WheelEvent) => {
      if (!e.deltaY || e.ctrlKey) return;
      e.preventDefault(); record(); if (Math.abs(e.deltaY) >= 2) reveal();
    };
    const touchStart = (e: TouchEvent) => { input.current.touch = true; touchY = e.touches.length === 1 ? e.touches[0].clientY : null; record(); };
    const touchMove = (e: TouchEvent) => {
      if (touchY === null || e.touches.length !== 1) return;
      e.preventDefault(); record(); if (Math.abs(e.touches[0].clientY - touchY) > 8) reveal();
    };
    const touchEnd = (e: TouchEvent) => { input.current.touch = e.touches.length > 0; if (!input.current.touch) touchY = null; record(); };
    const keys = ["ArrowDown", "ArrowUp", "PageDown", "PageUp", " ", "Home", "End", "Escape"];
    const down = (e: KeyboardEvent) => {
      if (e.key === "Tab") { e.preventDefault(); if (current.current === "waiting") skip.current?.focus(); return; }
      if (keys.includes(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault(); input.current.keys.add(e.key); record();
        if (["ArrowDown", "PageDown", " ", "Escape"].includes(e.key)) reveal();
      }
    };
    const up = (e: KeyboardEvent) => { if (input.current.keys.delete(e.key)) { e.preventDefault(); record(); } };
    const blur = () => { input.current.keys.clear(); input.current.touch = false; record(); };
    window.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("touchstart", touchStart, { passive: true });
    window.addEventListener("touchmove", touchMove, { passive: false });
    window.addEventListener("touchend", touchEnd, { passive: true });
    window.addEventListener("touchcancel", touchEnd, { passive: true });
    window.addEventListener("keydown", down); window.addEventListener("keyup", up); window.addEventListener("blur", blur);
    return () => {
      root.style.overflow = previous[0]; document.body.style.overflow = previous[1];
      window.scrollTo({ top: 0, behavior: "instant" });
      window.removeEventListener("wheel", wheel); window.removeEventListener("touchstart", touchStart);
      window.removeEventListener("touchmove", touchMove); window.removeEventListener("touchend", touchEnd);
      window.removeEventListener("touchcancel", touchEnd); window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up); window.removeEventListener("blur", blur);
    };
  }, [reveal]);
  useEffect(() => {
    if (phase !== "opening") return;
    const timer = setTimeout(() => { current.current = "settling"; setPhase("settling"); }, reduced ? 0 : 1100);
    return () => clearTimeout(timer);
  }, [phase, reduced]);
  useEffect(() => {
    if (phase !== "settling") return;
    const timer = setInterval(() => {
      const i = input.current;
      if (!i.touch && !i.keys.size && performance.now() - i.last > 280) onFinish();
    }, 40);
    return () => clearInterval(timer);
  }, [phase, onFinish]);

  return <div ref={dialog} role="dialog" aria-modal="true" aria-label="Welcome to tethr" tabIndex={-1} className={styles.opening} data-state={phase} data-reduced={reduced}>
    <div className={`${styles.curtain} ${styles.curtainLeft}`} /><div className={`${styles.curtain} ${styles.curtainRight}`} />
    <div className={styles.openingCentre}>
      <img src="/pangea-agents/brand/tethr-wordmark.png" width="1600" height="492" alt="tethr" />
      <button ref={skip} onClick={reveal} disabled={phase !== "waiting"} aria-label="Open the window">Enter <span aria-hidden="true">↗</span></button>
    </div>
  </div>;
}
