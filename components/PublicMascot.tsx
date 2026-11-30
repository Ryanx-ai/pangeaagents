"use client";

import { useId } from "react";

export type PublicMascotId = "ryan" | "jenn";
export type PublicMascotPose = "welcome" | "thinking" | "working" | "presenting";

export const CLAY_WELCOME = "/pangea-agents/brand/ryan-jenn-clay-welcome-v1.webp";
export const CLAY_POSES = "/pangea-agents/brand/ryan-jenn-clay-poses-v1.webp";

// Measured from the alpha silhouettes, in each 512 × 512 pose cell.
// Register the soles, not the full silhouette (hair and hands vary by pose).
export const CLAY_POSE_REGISTRATION = {
  ryan: { centers: [288, 255.5, 262.5], floor: 499 },
  jenn: { centers: [278.5, 253.5, 260.5], floor: 500 },
} as const;

export default function PublicMascot({ person, pose = "welcome", className, label }: {
  person: PublicMascotId;
  pose?: PublicMascotPose;
  className?: string;
  label?: string;
}) {
  const clipId = useId().replace(/:/g, "");
  const row = person === "ryan" ? 0 : 1;
  const column = pose === "working" ? 1 : pose === "presenting" ? 2 : 0;
  const welcome = pose === "welcome";
  const viewBox = welcome ? `${row ? 736 : 0} 0 768 1024` : `${column * 512 + 60} ${row * 512} 400 512`;

  return <div className={className} data-mascot={person} data-mascot-pose={pose}
    role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
    <svg viewBox={viewBox} aria-hidden="true" focusable="false">
      {welcome && !row && <defs><clipPath id={clipId}><rect width="736" height="1024" /></clipPath></defs>}
      <image href={welcome ? CLAY_WELCOME : CLAY_POSES} width="1536" height="1024"
        clipPath={welcome && !row ? `url(#${clipId})` : undefined} />
    </svg>
  </div>;
}
