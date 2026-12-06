import type { CSSProperties } from "react";

export type BoxheadKind = "clay" | "anime" | "pixel" | "flat" | "abstract";

/** Original editable companions; the raster characters retain generated alpha. */
export default function Boxhead({ kind = "clay", pose = "stand", colour = "#f2d9bd", shape = 0, className = "", eager = false }: {
  kind?: BoxheadKind; pose?: "stand" | "float" | "peek"; colour?: string; shape?: number; className?: string; eager?: boolean;
}) {
  if (kind === "clay" || kind === "anime") {
    const name = kind === "anime" ? "anime-agent-v2" : pose === "peek" ? "lead-peek" : pose === "float" ? "lead-float" : "lead-pose";
    return <img className={className} src={`/pangea-agents/skyfall/${name}.webp`} alt="" aria-hidden="true" draggable={false}
      width={pose === "peek" && kind === "clay" ? 900 : 800} height={pose === "peek" && kind === "clay" ? 600 : 1200}
      loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : "auto"} />;
  }
  const style = { "--mascot-fill": colour } as CSSProperties;
  if (kind === "pixel") return <svg className={className} style={style} viewBox="0 0 160 210" fill="none" aria-hidden="true" shapeRendering="crispEdges">
    <path fill="#25172f" d="M30 10h95v10h10v85h-10v10h-10v15h20v-15h10v-15h15v35h-10v10h-30v30h-5v30H85v-35H70v35H40v-45H25v-10H10v-25h15v-10h20v-10H30v-10H20V20h10z"/>
    <path fill="#9f86ce" d="M30 20h10v75H30zM40 95h85v10H40zM40 135h15v50H40z"/>
    <path fill="var(--mascot-fill)" d="M40 20h75v10h10v65H40zM55 115h50v45H95v35H85v-35H70v35H50v-40H40v-15H25v-10h25zM105 125h30v-10h10v20h-40z"/>
    <path fill="#241b29" d="M55 55h10v15H55zM95 55h10v15H95z"/><path fill="#fff6de" d="M45 25h60v5H45z"/>
  </svg>;
  if (kind === "abstract") return <svg className={className} style={style} viewBox="0 0 180 240" fill="none" aria-hidden="true">
    <path fill="#8d68ff" d="M24 19 131 5l33 49-28 75-111-6-15-52z"/>
    <path fill="var(--mascot-fill)" d="m24 19 107-14 5 124-111-6z"/><path fill="#bba4ff" d="m24 19 35 12 20-21z"/>
    <path fill="#f3dbb7" d="m61 122 54 6-4 62-36-3z"/><path fill="#65e6ec" d="m61 126-53 18 7 20 54-14zM115 129l48 28-10 20-47-28z"/>
    <path fill="#8d68ff" d="m75 180 34 7-4 49H81z"/><path fill="#65e6ec" d="m108 180 35-10 8 19-41 20z"/><circle fill="#15121e" cx="59" cy="73" r="7"/><circle fill="#15121e" cx="104" cy="70" r="7"/>
  </svg>;
  return <svg className={className} style={style} viewBox="0 0 180 240" fill="none" aria-hidden="true">
    <g transform="rotate(9 90 120)" stroke="#22172d" strokeWidth="5" strokeLinejoin="round">
      <path fill="var(--mascot-fill)" d="M65 119c-8 15-19 31-23 53-3 14 15 19 21 8l9-18-5 57c0 13 22 14 25 2l9-34 4 34c2 11 24 11 23-2l-7-57 11 18c9 10 24-1 18-12l-21-43z"/>
      <path fill="var(--mascot-fill)" d={shape === 1 ? "M22 23Q84 5 151 22L157 117Q80 135 20 119Z" : shape === 2 ? "M39 13H144Q160 14 156 31L141 115Q138 128 120 128H29Q12 125 17 109L25 30Q28 14 39 13Z" : "M33 15H143Q158 15 158 32L152 111Q151 127 135 127H31Q14 127 16 108L20 30Q21 15 33 15Z"}/>
    </g><ellipse fill="#22172d" cx="64" cy="67" rx="6" ry="8"/><ellipse fill="#22172d" cx="107" cy="74" rx="6" ry="8"/>
  </svg>;
}
