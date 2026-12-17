import { cast } from "./example-agents.mjs";

/** Presentation values only: seeking these timelines never creates or deploys an agent. */
export const clamp01 = (value: number): number =>
  Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));

/** Smoothstep with stable values outside the range and at a zero-width boundary. */
export function smoothRange(start: number, end: number, progress: number): number {
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 0;
  const p = clamp01(progress);
  if (end <= start) return p >= start ? 1 : 0;
  const t = clamp01((p - start) / (end - start));
  return t * t * (3 - 2 * t);
}

// Front projection of the original Tripo surface in thousandths of bind height.
// Cut at the narrowest point under the chin. The same measurements drive the
// first SVG, the WebGL lens and both pairs of eyes.
export const buckyFace = {
  width: 658, height: 595, chin: .405, centre: .7025,
  eyeOffset: 129, eyeY: 375, radius: 39, travelX: 22, travelY: 16,
  frustum: 6.5, figureScale: 2.44, openingHeight: 1.2,
  path: "M329 0 C446 0 551 8 605 69 C654 124 663 186 656.8 295 C651 404 648 488 605 532 C553 586 450 595 329 595 C208 595 105 586 53 532 C10 488 7 404 1.2 295 C-5 186 4 124 53 69 C107 8 212 0 329 0 Z",
} as const;

export function gazeOffset(x: number, y: number) {
  const length = Math.max(1, Math.hypot(x,y));
  return { x: buckyFace.travelX*x/length, y: -buckyFace.travelY*y/length };
}

export type IntroStage = "outline" | "head" | "flight" | "crew" | "headline";

export function introFrame(progress: number) {
  const p = clamp01(progress);
  const sceneOpacity = smoothRange(.04, .16, p);
  const headlineOpacity = smoothRange(.62, .84, p);
  const stage: IntroStage = p < .16 ? "outline" : p < .255 ? "head" : p < .42 ? "flight" : p < .62 ? "crew" : "headline";
  return {
    progress: p,
    vectorOpacity: 1 - sceneOpacity,
    sceneOpacity,
    bodyOpacity: smoothRange(.255, .465, p),
    outlineOpacity: smoothRange(.265, .39, p) * (1 - headlineOpacity),
    headlineOpacity,
    ctaOpacity: smoothRange(.74, .84, p),
    // The scene owns its choreography over this same global intro range.
    sceneProgress: p,
    stage,
  };
}

export function creatorFrame(progress: number) {
  const p = clamp01(progress);
  const stage: 0 | 1 | 2 = p < .34 ? 0 : p < .7 ? 1 : 2;
  const local = stage === 0 ? p / .34 : stage === 1 ? (p - .34) / .36 : (p - .7) / .3;
  const toAssign = smoothRange(.29, .39, p);
  // Keep the action legible through the cursor press before showing its result.
  const toDeploy = smoothRange(.71, .81, p);
  return {
    progress: p,
    stage,
    local: clamp01(local),
    customiseVisibility: 1 - toAssign,
    assignVisibility: toAssign * (1 - toDeploy),
    deployVisibility: toDeploy,
    nameVisibility: smoothRange(.23, .30, p),
    deployCursorVisibility: smoothRange(.52, .57, p) * (1 - smoothRange(.70, .75, p)),
    deployCursorTravel: smoothRange(.56, .66, p),
    deployPress: smoothRange(.66, .68, p) * (1 - smoothRange(.68, .71, p)),
    // Presentation state only; reversing scroll also reverses this cue.
    deployed: p >= .69,
    // A visual readiness cue, never permission or execution state.
    ready: smoothRange(.76, .88, p),
  };
}

export const creatorStops = [.16, .52, .91] as const;
export const introStop = .92;
export const defaultAgentName = cast.bucky.name;
export const defaultTask = "Read meeting requests, check my calendar, and prepare a reply.";

export function safeAgentName(raw: string): string {
  const normalised = raw.trim().replace(/\s+/gu, " ");
  return Array.from(normalised).slice(0, 24).join("").trimEnd() || defaultAgentName;
}

/** Reveal a copy of the task; the editable source must remain in its own state. */
export function typedTask(task: string, progress: number): string {
  const characters = Array.from(task);
  return characters.slice(0, Math.ceil(characters.length * clamp01(progress))).join("");
}
