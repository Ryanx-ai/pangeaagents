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

export type IntroStage = "outline" | "assembly" | "crew" | "headline";

export function introFrame(progress: number) {
  const p = clamp01(progress);
  const sceneOpacity = smoothRange(.04, .16, p);
  const headlineOpacity = smoothRange(.62, .84, p);
  const stage: IntroStage = p < .12 ? "outline" : p < .42 ? "assembly" : p < .62 ? "crew" : "headline";
  return {
    progress: p,
    vectorOpacity: 1 - sceneOpacity,
    sceneOpacity,
    outlineOpacity: smoothRange(.17, .28, p) * (1 - headlineOpacity),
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
export const defaultAgentName = "Bucky";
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
