import { cast } from "./example-agents.mjs";

export const choices = {
  head: ["classic","wide","tall"],
  hair: ["none","bob","sweep","buns","curls","tuft"],
  eyes: ["dots","happy","sad","wink","curious","sleepy"],
  body: ["classic","compact","tall"],
  outfit: ["none","jacket","utility","hoodie","orbit","varsity"],
  style: ["clay","gloss","wire"],
} as const;
export type Category = keyof typeof choices;
export type Appearance = { [K in Category]: typeof choices[K][number] } & {
  color:string; hairColor:string; outfitColor:string;
};
export const palettes = {
  color: { Porcelain:"#ffdab9", Lilac:"#bba4e0", Lagoon:"#91d0cb", Honey:"#e2b96f", Rose:"#ed9c91", Sky:"#91b5e6" },
  hairColor: { Espresso:"#37272b", Chestnut:"#924435", Caramel:"#d78c4f", Floss:"#e99ca7", Iris:"#8264ad", Slate:"#374963" },
  outfitColor: { Periwinkle:"#8074cc", Cherry:"#b14255", Seafoam:"#408f84", Mango:"#f3a040", Blush:"#df85a3", Ink:"#343551" }
};
export const original: Appearance = {
  head:"classic",body:"classic",eyes:"dots",hair:"none",outfit:"none",style:"clay",
  color:palettes.color.Porcelain,hairColor:palettes.hairColor.Chestnut,outfitColor:palettes.outfitColor.Periwinkle
};
export function surprise(current:Appearance): Appearance {
  const pick = <T,>(values:readonly T[]) => values[Math.floor(Math.random()*values.length)];
  return { ...current, hair:pick(choices.hair.slice(1).filter(s=>s!==current.hair)),
    outfit:pick(choices.outfit.slice(1).filter(s=>s!==current.outfit)),eyes:pick(choices.eyes),
    hairColor:pick(Object.values(palettes.hairColor)),outfitColor:pick(Object.values(palettes.outfitColor)) };
}

export const friends = [
  {...cast.pip, look:{...original,hair:"bob",outfit:"utility",outfitColor:"#b38bc4"}},
  {...cast.kit, look:{...original,hair:"sweep",hairColor:"#493232",outfit:"utility",outfitColor:"#779688"}},
  {...cast.nova, look:{...original,hair:"buns",hairColor:"#645197",outfit:"orbit",outfitColor:"#4b70be",eyes:"wink"}},
  {...cast.sunny, look:{...original,hair:"curls",hairColor:"#633d2c",outfit:"hoodie",outfitColor:"#f4a336",eyes:"happy"}},
] as const satisfies readonly {id:string; name:string; look:Appearance}[];

export const rigNames = ["bucky","pip","kit","nova","sunny"] as const;
export function presetIndex(look: Appearance) {
  const friend = friends.findIndex(({look: preset}) =>
    look.hair === preset.hair && look.outfit === preset.outfit && look.eyes === preset.eyes &&
    look.outfitColor === preset.outfitColor && look.hairColor === preset.hairColor);
  return friend + 1;
}

// A deliberately local vocabulary, without a remote prompt or a generated asset.
const colours: Record<string,string> = {
  black:"#282135",white:"#fff4e9",pink:"#ed91b1",red:"#d9394a",orange:"#ec7b3d",
  lilac:"#b38bc4",lavender:"#b38bc4",purple:"#9366c2",blue:"#537ce4",mint:"#78c9b2",
  green:"#599a74",teal:"#299a92",sage:"#779688",yellow:"#f9bf36",brown:"#664033",
  blonde:"#edc883",blond:"#edc883",ginger:"#b35333",silver:"#b3c2ce",auburn:"#954937",
};
const aliases = {
  hoodie:"hoodie",hooded:"hoodie",sweatshirt:"hoodie",overalls:"utility",dungarees:"utility",
  varsity:"varsity",jacket:"jacket",orbit:"orbit",spacesuit:"orbit",astronaut:"orbit",
} as const;
const haircuts = {
  bob:"bob",buns:"buns",bun:"buns",curl:"curls",curls:"curls",curly:"curls",tuft:"tuft",
  spikes:"tuft",spiky:"tuft",sweep:"sweep",swept:"sweep",bald:"none",
} as const;
export function describeLook(input:string, current:Appearance):Appearance|null {
  const tokens:string[] = input.toLowerCase().replace(/\bspace suit\b/g,"spacesuit").match(/[a-z]+/g) ?? [];
  const base = friends.find(f=>tokens.includes(f.name.toLowerCase()) || tokens.includes(f.id));
  const next:Appearance = {...(base?.look ?? current)};
  let hit = !!base;
  let pigment:string|undefined;
  for(const word of tokens) {
    if (Object.hasOwn(colours,word)) { pigment=colours[word]; continue; }
    if (Object.hasOwn(aliases,word)) {
      if (!(word==="jacket" && tokens.includes("varsity"))) next.outfit=aliases[word as keyof typeof aliases];
      if (pigment) next.outfitColor=pigment;
    } else if (Object.hasOwn(haircuts,word) || (word==="hair" && pigment)) {
      next.hair=word==="hair" ? next.hair==="none"?"bob":next.hair : haircuts[word as keyof typeof haircuts];
      if (pigment) next.hairColor=pigment;
    } else if (choices.eyes.some(e=>e===word)) {
      next.eyes=word as Appearance["eyes"];
    } else if (word==="glossy" || word==="gloss") next.style="gloss";
    else if (word==="compact" || word==="tall") next.body=word;
    else if (word==="wide") next.head="wide";
    else if (word===cast.bucky.name.toLowerCase() || word===cast.bucky.id || word==="original") Object.assign(next,original);
    else continue;
    hit=true;
    pigment=undefined;
  }
  if (pigment) {
    if(next.outfit==="none")next.outfit="hoodie";
    next.outfitColor=pigment;
    hit=true;
  }
  return hit ? next : null;
}
