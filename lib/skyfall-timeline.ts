export function clamp(value: number, min = 0, max = 1) {
  return Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));
}

/** One reversible scroll timeline; no task execution or elapsed-time simulation. */
export function storyFrame(progress: number) {
  const p = clamp(progress);
  const stage = p < 1 / 3 ? 0 : p < 2 / 3 ? 1 : 2;
  return { stage, local: clamp(p * 3 - stage), progress: p };
}

export function storyScrollTarget(top: number, height: number, viewport: number, stage: number) {
  return top + Math.max(0, height - viewport) * clamp(stage / 2);
}

export const exampleBrief = "Turn these notes into a launch plan.";
export const workflowNodes = [
  { id: "receive", title: "Receive brief", kind: "Trigger", x: 35, y: 30, detail: "The manager receives your brief and source notes." },
  { id: "scope", title: "Check scope", kind: "Review", x: 285, y: 30, detail: "Confirm the objective, available tools and permissions." },
  { id: "delegate", title: "Delegate", kind: "Action", x: 535, y: 30, detail: "Give each agent a clear part of the work." },
  { id: "research", title: "Research", kind: "Agent", x: 35, y: 190, detail: "Collect the facts and keep sources with the findings." },
  { id: "design", title: "Design", kind: "Agent", x: 285, y: 190, detail: "Prepare a visual direction from the same brief." },
  { id: "writing", title: "Writing", kind: "Agent", x: 535, y: 190, detail: "Draft the launch message using the findings." },
  { id: "gather", title: "Gather results", kind: "Output", x: 160, y: 350, detail: "Bring the team's work into one reviewable draft." },
  { id: "review", title: "Your review", kind: "You", x: 445, y: 350, detail: "You review the result before anything is sent or published." },
] as const;
