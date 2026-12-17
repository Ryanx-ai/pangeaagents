import { cast } from "./example-agents.mjs";

export type DemoRoute = "clear" | "conflict" | "disconnected";
export const bound = (n: number) => Math.max(0, Math.min(1, Number.isFinite(n) ? n : 0));
export const meetingRule = "When a meeting request arrives…";
export function agencyFrame(progress: number) {
  const p = bound(progress);
  const stage = p < .3 ? 0 : p < .66 ? 1 : 2;
  const local = stage === 0 ? p / .3 : stage === 1 ? (p - .3) / .36 : (p - .66) / .34;
  return { progress: p, stage, local: bound(local), typed: meetingRule.slice(0, Math.ceil(bound(local * 1.6) * meetingRule.length)) };
}
export const stagePositions = [.012, .315, .674] as const;
export const meetingSteps = [
  { id: "email", title: "Email arrives", tool: "Inbox", detail: "A fictional meeting request supplies Tuesday, 10:00 SGT and a 30-minute duration.", output: "Meeting request", permission: "Read selected email" },
  { id: "understand", title: "Read the request", tool: "Your agent", detail: "Identify the intent, time and duration. If a detail is missing, ask before proceeding.", output: "Structured meeting details", permission: "Analyse this request" },
  { id: "availability", title: "Check availability", tool: "Calendar", detail: "Check the proposed time and the approved rule. A conflict pauses the example for your input.", output: "Available slot or conflict", permission: "Read calendar availability" },
  { id: "event", title: "Create the event", tool: "Calendar", detail: "Only after the slot and policy are checked. The event receipt must exist before the reply claims the meeting is booked.", output: "Confirmed event receipt", permission: "Create one calendar event" },
  { id: "reply", title: "Confirm by email", tool: "Inbox", detail: "Prepare a reply from the confirmed event. This illustrative route assumes an approved sending rule and grants no real permissions.", output: "Reply receipt", permission: "Send under an approved rule" },
  { id: "brief", title: "Brief you", tool: "Telegram", detail: "Summarise the confirmed event and reply. A failed or unconfirmed step would remain visible instead of being labelled complete.", output: "Meeting arranged · Tuesday, 10:00 SGT", permission: "Send to your chosen chat" },
] as const;
export function meetingOutcome(route: DemoRoute, progress = 1) {
  if (route === "conflict") return { state: "needs-input", title: "That time is taken.", detail: "Choose another slot before the event or reply is created.", receipts: [] };
  if (route === "disconnected") return { state: "needs-connection", title: "Calendar needs connecting.", detail: "Reconnect before checking availability. Nothing has been booked or sent.", receipts: [] };
  if (route !== "clear") return { state: "unknown", title: "Status unavailable.", detail: "The example has no verified outcome.", receipts: [] };
  if (bound(progress) < .9) return { state: "working", title: "Arranging the meeting…", detail: "Following the request through the example.", receipts: [] };
  return { state: "completed", title: "Meeting arranged.", detail: "Tuesday, 10:00 SGT · 30 minutes", receipts: ["Calendar event created", "Email reply confirmed", "Telegram brief ready"] };
}

export const relay = [
  { ...cast.bucky, scene: "library", step: "Trigger", place: "The library", description: `${cast.bucky.name} spots a meeting request and passes the details to ${cast.pip.name}.`, actions: ["Catching the brief", "Reading the email", "Picking out the details", "Writing the brief", `Over to ${cast.pip.name}`] },
  { ...cast.pip, scene: "linen", step: "Connect", place: "The studio", description: `${cast.pip.name} checks the calendar and sends the open slot to ${cast.kit.name}.`, actions: [`Catching ${cast.bucky.name}’s brief`, "Reading the request", "Checking the calendar", "Noting the open slot", `Over to ${cast.kit.name}`] },
  { ...cast.kit, scene: "neon", step: "Work", place: "The night shift", description: `${cast.kit.name} books the slot, replies by email and sends you a Telegram brief.`, actions: [`Catching ${cast.pip.name}’s note`, "Reviewing the time", "Adding the event", "Writing the reply", "Back to you"] },
] as const;

export function sceneFraction(local: number, blocked: boolean) {
  return blocked ? .23 : bound(local);
}
export function relayTime(stage: number, local: number) {
  const first = [0, .30, .66][stage];
  const last = [.30, .66, 1][stage];
  // Leave a small margin for fractional viewport pixels at the scene boundaries.
  return first + (last-first) * Math.min(.998, Math.max(.002, bound(local)));
}
