import { Box, Circle, Layers3 } from "lucide-react";
import type { Appearance, Category } from "../lib/bucky-look";

const locks = {
  none: "",
  bob: "M4 21Q0 2 15 3Q31 2 28 21L24 23L23 12Q19 12 16 7Q11 13 8 13V23Z",
  sweep: "M4 17Q2 1 15 3Q26 2 28 13L22 10L23 13L17 9Q14 13 4 17Z",
  buns: "M5 14Q4 4 16 4T27 14Q20 14 16 8Q12 13 5 14Z",
  curls: "M4 14Q1 9 6 8Q5 3 11 4Q14 0 18 4Q24 1 25 7Q31 7 27 15L23 14Q20 17 17 13Q12 17 10 13Q6 17 4 14Z",
  tuft: "M4 16Q1 12 6 8L4 3L13 5L14 1L21 5L27 3L26 9L30 13L22 13L20 10L11 14L12 10Z"
};
export function Hair({cut,colour}:{cut:Appearance["hair"];colour:string}){
  return <g fill={colour}>
    {cut==="buns"&&<><circle cx="5" cy="6" r="5"/><circle cx="27" cy="6" r="5"/></>}
    <path d={locks[cut]} />
    {cut==="bob"&&<path d="M21 8L25 7" stroke="#e1bcff" strokeWidth="2" strokeLinecap="round"/>}
  </g>;
}
export function EyePair({mood}:{mood:Appearance["eyes"]}){
  return <g stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" fill="none">
    {[-1,1].map(s=><g key={s} transform={`translate(${s*6} 0) scale(${s} 1)`}>
      {mood==="happy"||mood==="wink"&&s===1 ? <path d="M-3 1Q0-4.6 3 1"/> :
        mood==="sad"? <path d="M-3-2Q-1 1 3 1"/> :
        mood==="sleepy"? <path d="M-3 0Q0 4 3 0"/> :
        <circle stroke="none" fill="currentColor" r={mood==="curious"?s===1?1.6:3.3:2.35}/>}
    </g>)}
  </g>;
}

export default function BuckyPreview({category,id,look}:{category:Category;id:string;look:Appearance}){
  if(category==="head") return <i style={{width:id==="wide"?30:23,height:id==="tall"?29:22}}/>;
  if(category==="body") return <Circle size={id==="compact"?19:id==="classic"?24:28}/>;
  if(category==="style") return <Layers3 size={25}/>;
  if(category==="outfit"&&id==="none") return <Box size={23}/>;
  return <svg viewBox="0 0 32 28" aria-hidden="true" width="32" height="28">
    {category==="outfit"? <g strokeLinejoin="round" stroke="#f7ece0" strokeWidth=".8">
      <path fill={id==="orbit"||id==="varsity"||id==="utility"?"#f5e8d4":look.outfitColor} d="M11 3L5 5L1 13L7 16L9 13L8 25H24L23 13L25 16L31 13L27 5L21 3Q16 9 11 3Z"/>
      {id==="utility"&&<path fill={look.outfitColor} d="M9 4H12V11H20V4H23V25H9ZM13 14H19V19H13Z"/>}
      {id==="jacket"&&<path fill="none" d="M16 6V25M9 5L12 12L16 7L20 12L23 5M10 19L13 16M22 19L19 16"/>}
      {id==="hoodie"&&<path fill={look.outfitColor} d="M8 5Q9-3 23 3L25 6L16 9ZM10 21L12 16H20L22 21ZM14 8V13M18 8V13"/>}
      {id==="orbit"&&<><rect x="10" y="9" width="12" height="11" rx="2" fill={look.outfitColor}/><path d="M12 12H20M12 16H15" strokeWidth="2" /></>}
      {id==="varsity"&&<path fill={look.outfitColor} d="M8 5L12 3L16 7L20 3L24 5V25H8ZM16 7V25M18 10H21V14H18Z"/>}
    </g>:<><rect x="5" y="5" width="22" height="21" rx="6" fill={category==="hair"?look.color:"none"} stroke="#f9f0ff" strokeOpacity=".7"/>
      <g transform="translate(16 17)" color={category==="hair"?"#302334":"#f8e8ff"}><EyePair mood={category==="eyes"?id as Appearance["eyes"]:"dots"}/></g>
      {category==="hair"&&<Hair cut={id as Appearance["hair"]} colour={look.hairColor}/>}</>}
  </svg>;
}
