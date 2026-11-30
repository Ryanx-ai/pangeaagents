import type { CSSProperties } from "react";
export type Outfit = "manager" | "casual" | "creative";
const sheets = {
  manager: "manager-ryan-sheet",
  casual: "maple-ryan",
  creative: "designer-ryan",
};
export default function Sprite({
  outfit = "manager",
  size = 144,
  working = false,
  still = false,
}: {
  outfit?: Outfit;
  size?: number;
  working?: boolean;
  still?: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      className={`sprite ${still ? "still" : ""}`}
      style={
        {
          "--size": `${size}px`,
          width: "var(--size)",
          height: "calc(var(--size) * 208 / 192)",
          backgroundImage: `url(/pangea-agents/assets/${sheets[outfit]}.png)`,
          backgroundSize:
            "calc(var(--size) * 8) calc(var(--size) * 208 / 192 * 11)",
          backgroundPositionY: working
            ? "calc(var(--size) * 208 / 192 * -7)"
            : 0,
          "--sprite-end": "calc(var(--size) * -6)",
        } as CSSProperties
      }
    />
  );
}
