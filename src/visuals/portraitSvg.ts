export interface PortraitOptions {
  characterId: string;
  name: string;
  species: string;
  expression?: string;
}

interface Palette {
  bgTop: string;
  bgBot: string;
  halo: string;
  cloak: string;
  cloakShade: string;
  accent: string;
  hair: string;
  hairHighlight: string;
  skin: string;
  skinShade: string;
  eye: string;
  earOrHorn: string;
  earInner: string;
}

function getPalette(characterId: string, species: string): Palette {
  if (characterId === "core.talia_redbrier") {
    return {
      bgTop: "#2f2217",
      bgBot: "#1c1510",
      halo: "#e5a347",
      cloak: "#7a4424",
      cloakShade: "#4f2a15",
      accent: "#d99b43",
      hair: "#8c4a27",
      hairHighlight: "#b66b3c",
      skin: "#ecc6a4",
      skinShade: "#d1a37d",
      eye: "#d48a28",
      earOrHorn: "#783c1f",
      earInner: "#d99b82",
    };
  }
  if (characterId === "core.vespera_ashbloom") {
    return {
      bgTop: "#331e1d",
      bgBot: "#1b1212",
      halo: "#e69d5a",
      cloak: "#5f262a",
      cloakShade: "#3d1619",
      accent: "#d8a256",
      hair: "#2f1b20",
      hairHighlight: "#5a3238",
      skin: "#e8c4bc",
      skinShade: "#ca9c93",
      eye: "#db863d",
      earOrHorn: "#3a2420",
      earInner: "#b88a54",
    };
  }
  if (characterId === "core.seren_vale") {
    return {
      bgTop: "#20262b",
      bgBot: "#151618",
      halo: "#c99f62",
      cloak: "#32434c",
      cloakShade: "#1f2b31",
      accent: "#d4c3a3",
      hair: "#3c4349",
      hairHighlight: "#646d75",
      skin: "#edd4bf",
      skinShade: "#cfaf95",
      eye: "#5b8fa6",
      earOrHorn: "#edd4bf",
      earInner: "#d8a991",
    };
  }
  if (characterId === "core.asst_bram" || species === "dwarf") {
    return {
      bgTop: "#2b2118",
      bgBot: "#18130f",
      halo: "#de9542",
      cloak: "#59432f",
      cloakShade: "#39291b",
      accent: "#c47d34",
      hair: "#6e3f21",
      hairHighlight: "#9a5d34",
      skin: "#dfaf8c",
      skinShade: "#be8c68",
      eye: "#5a7560",
      earOrHorn: "#dfaf8c",
      earInner: "#c48d6f",
    };
  }
  if (characterId === "core.asst_lyris" || species === "elf") {
    return {
      bgTop: "#24291f",
      bgBot: "#161813",
      halo: "#d9b36c",
      cloak: "#475c43",
      cloakShade: "#2c3b29",
      accent: "#d4b06a",
      hair: "#bfa26a",
      hairHighlight: "#dec692",
      skin: "#f0d9c2",
      skinShade: "#d4b69a",
      eye: "#66916a",
      earOrHorn: "#f0d9c2",
      earInner: "#dbaf95",
    };
  }
  if (species === "monster_folk") {
    return {
      bgTop: "#1f2b27",
      bgBot: "#141917",
      halo: "#c9ad59",
      cloak: "#3e5c52",
      cloakShade: "#263b34",
      accent: "#d99d4a",
      hair: "#365041",
      hairHighlight: "#577d67",
      skin: "#c7d4b8",
      skinShade: "#9eb08c",
      eye: "#d49a35",
      earOrHorn: "#577d67",
      earInner: "#a9bc98",
    };
  }
  return {
    bgTop: "#2b221a",
    bgBot: "#191410",
    halo: "#dfa046",
    cloak: "#4d3d30",
    cloakShade: "#30251d",
    accent: "#d8a04f",
    hair: "#4f3728",
    hairHighlight: "#7a5841",
    skin: "#e9c5a6",
    skinShade: "#cca17d",
    eye: "#7e6748",
    earOrHorn: "#e9c5a6",
    earInner: "#d4a38a",
  };
}

function getHaloOpacity(expression: string): number {
  switch (expression) {
    case "blush":
    case "warm":
    case "smiling":
    case "laughing":
    case "flirty":
      return 0.34;
    case "tense":
    case "guarded":
    case "sad":
      return 0.16;
    case "tired":
      return 0.18;
    default:
      return 0.25;
  }
}

function renderEyesAndBrows(expression: string, pal: Palette): string {
  const browColor = pal.hair;
  switch (expression) {
    case "laughing":
    case "warm":
      return `
        <path d="M136 184 Q152 175 168 183" fill="none" stroke="${browColor}" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M192 183 Q208 175 224 184" fill="none" stroke="${browColor}" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M140 202 Q153 190 166 202" fill="none" stroke="#2a1d17" stroke-width="3.4" stroke-linecap="round"/>
        <path d="M194 202 Q207 190 220 202" fill="none" stroke="#2a1d17" stroke-width="3.4" stroke-linecap="round"/>
      `;
    case "smiling":
    case "blush":
      return `
        <path d="M137 183 Q153 176 167 183" fill="none" stroke="${browColor}" stroke-width="3" stroke-linecap="round"/>
        <path d="M193 183 Q207 176 223 183" fill="none" stroke="${browColor}" stroke-width="3" stroke-linecap="round"/>
        <ellipse cx="153" cy="202" rx="9" ry="10.5" fill="#2a1d17"/>
        <ellipse cx="207" cy="202" rx="9" ry="10.5" fill="#2a1d17"/>
        <ellipse cx="153" cy="203" rx="6.5" ry="7.8" fill="${pal.eye}"/>
        <ellipse cx="207" cy="203" rx="6.5" ry="7.8" fill="${pal.eye}"/>
        <circle cx="153" cy="203" r="3.4" fill="#1b120e"/>
        <circle cx="207" cy="203" r="3.4" fill="#1b120e"/>
        <circle cx="156" cy="198" r="2.8" fill="#fff8ea"/>
        <circle cx="210" cy="198" r="2.8" fill="#fff8ea"/>
      `;
    case "flirty":
      return `
        <path d="M137 186 Q153 180 167 185" fill="none" stroke="${browColor}" stroke-width="3" stroke-linecap="round"/>
        <path d="M193 181 Q208 172 224 180" fill="none" stroke="${browColor}" stroke-width="3" stroke-linecap="round"/>
        <path d="M139 200 Q153 192 167 201" fill="none" stroke="#2a1d17" stroke-width="3.5" stroke-linecap="round"/>
        <ellipse cx="153" cy="204" rx="8.5" ry="7.2" fill="${pal.eye}"/>
        <circle cx="153" cy="204" r="3.4" fill="#1b120e"/>
        <circle cx="156" cy="201" r="2.3" fill="#fff8ea"/>
        <path d="M193 201 Q207 192 221 200" fill="none" stroke="#2a1d17" stroke-width="3.5" stroke-linecap="round"/>
        <ellipse cx="207" cy="204" rx="8.5" ry="7.2" fill="${pal.eye}"/>
        <circle cx="207" cy="204" r="3.4" fill="#1b120e"/>
        <circle cx="210" cy="201" r="2.3" fill="#fff8ea"/>
      `;
    case "tense":
    case "guarded":
      return `
        <path d="M137 180 L167 187" fill="none" stroke="${browColor}" stroke-width="3.4" stroke-linecap="round"/>
        <path d="M223 180 L193 187" fill="none" stroke="${browColor}" stroke-width="3.4" stroke-linecap="round"/>
        <ellipse cx="153" cy="203" rx="8.5" ry="7.5" fill="#2a1d17"/>
        <ellipse cx="207" cy="203" rx="8.5" ry="7.5" fill="#2a1d17"/>
        <ellipse cx="153" cy="203" rx="5.8" ry="5.5" fill="${pal.eye}"/>
        <ellipse cx="207" cy="203" rx="5.8" ry="5.5" fill="${pal.eye}"/>
        <circle cx="153" cy="203" r="2.8" fill="#1b120e"/>
        <circle cx="207" cy="203" r="2.8" fill="#1b120e"/>
        <circle cx="155" cy="200" r="2" fill="#fff8ea"/>
        <circle cx="209" cy="200" r="2" fill="#fff8ea"/>
      `;
    case "tired":
    case "sad":
      return `
        <path d="M137 188 L167 180" fill="none" stroke="${browColor}" stroke-width="2.8" stroke-linecap="round"/>
        <path d="M223 188 L193 180" fill="none" stroke="${browColor}" stroke-width="2.8" stroke-linecap="round"/>
        <path d="M141 204 Q153 209 165 204" fill="none" stroke="#2a1d17" stroke-width="3" stroke-linecap="round"/>
        <path d="M195 204 Q207 209 219 204" fill="none" stroke="#2a1d17" stroke-width="3" stroke-linecap="round"/>
      `;
    case "surprised":
      return `
        <path d="M137 177 Q153 168 167 177" fill="none" stroke="${browColor}" stroke-width="3" stroke-linecap="round"/>
        <path d="M193 177 Q207 168 223 177" fill="none" stroke="${browColor}" stroke-width="3" stroke-linecap="round"/>
        <ellipse cx="153" cy="201" rx="9.5" ry="12" fill="#2a1d17"/>
        <ellipse cx="207" cy="201" rx="9.5" ry="12" fill="#2a1d17"/>
        <ellipse cx="153" cy="201" rx="6.8" ry="8.5" fill="${pal.eye}"/>
        <ellipse cx="207" cy="201" rx="6.8" ry="8.5" fill="${pal.eye}"/>
        <circle cx="153" cy="201" r="2.6" fill="#1b120e"/>
        <circle cx="207" cy="201" r="2.6" fill="#1b120e"/>
        <circle cx="156" cy="196" r="3" fill="#fff8ea"/>
        <circle cx="210" cy="196" r="3" fill="#fff8ea"/>
      `;
    case "thoughtful":
      return `
        <path d="M137 183 Q153 179 167 184" fill="none" stroke="${browColor}" stroke-width="3" stroke-linecap="round"/>
        <path d="M193 181 Q208 175 223 183" fill="none" stroke="${browColor}" stroke-width="3" stroke-linecap="round"/>
        <ellipse cx="153" cy="202" rx="8.5" ry="9" fill="#2a1d17"/>
        <ellipse cx="207" cy="202" rx="8.5" ry="9" fill="#2a1d17"/>
        <ellipse cx="155" cy="200" rx="6" ry="6.5" fill="${pal.eye}"/>
        <ellipse cx="209" cy="200" rx="6" ry="6.5" fill="${pal.eye}"/>
        <circle cx="155" cy="200" r="2.9" fill="#1b120e"/>
        <circle cx="209" cy="200" r="2.9" fill="#1b120e"/>
        <circle cx="157" cy="197" r="2.2" fill="#fff8ea"/>
        <circle cx="211" cy="197" r="2.2" fill="#fff8ea"/>
      `;
    default:
      return `
        <path d="M137 184 Q153 179 167 184" fill="none" stroke="${browColor}" stroke-width="3" stroke-linecap="round"/>
        <path d="M193 184 Q207 179 223 184" fill="none" stroke="${browColor}" stroke-width="3" stroke-linecap="round"/>
        <ellipse cx="153" cy="202" rx="8.8" ry="9.5" fill="#2a1d17"/>
        <ellipse cx="207" cy="202" rx="8.8" ry="9.5" fill="#2a1d17"/>
        <ellipse cx="153" cy="202" rx="6.2" ry="7" fill="${pal.eye}"/>
        <ellipse cx="207" cy="202" rx="6.2" ry="7" fill="${pal.eye}"/>
        <circle cx="153" cy="202" r="3" fill="#1b120e"/>
        <circle cx="207" cy="202" r="3" fill="#1b120e"/>
        <circle cx="156" cy="198" r="2.5" fill="#fff8ea"/>
        <circle cx="210" cy="198" r="2.5" fill="#fff8ea"/>
      `;
  }
}

function renderMouth(expression: string): string {
  switch (expression) {
    case "smiling":
    case "warm":
      return `<path d="M164 240 Q180 253 196 240" fill="none" stroke="#6b3d30" stroke-width="3" stroke-linecap="round"/>`;
    case "laughing":
      return `<path d="M163 238 Q180 260 197 238 Z" fill="#8b4238" stroke="#5e2e27" stroke-width="2"/>`;
    case "flirty":
      return `<path d="M164 242 Q181 249 197 236" fill="none" stroke="#753d34" stroke-width="3" stroke-linecap="round"/>`;
    case "blush":
      return `<path d="M169 242 Q180 248 191 242" fill="none" stroke="#754137" stroke-width="2.6" stroke-linecap="round"/>`;
    case "tense":
    case "guarded":
      return `<path d="M168 244 L192 243" fill="none" stroke="#6c4539" stroke-width="2.8" stroke-linecap="round"/>`;
    case "sad":
    case "tired":
      return `<path d="M166 247 Q180 238 194 247" fill="none" stroke="#6c4539" stroke-width="2.6" stroke-linecap="round"/>`;
    case "surprised":
      return `<ellipse cx="180" cy="244" rx="7" ry="8.5" fill="#7a4037" stroke="#572c25" stroke-width="1.8"/>`;
    case "thoughtful":
      return `<path d="M170 243 Q180 241 190 244" fill="none" stroke="#6c4539" stroke-width="2.6" stroke-linecap="round"/>`;
    default:
      return `<path d="M167 241 Q180 247 193 241" fill="none" stroke="#6c4539" stroke-width="2.6" stroke-linecap="round"/>`;
  }
}

function renderSpeciesMotifs(
  characterId: string,
  species: string,
  pal: Palette,
): string {
  if (species === "wolfkin" || characterId === "core.talia_redbrier") {
    return `
      <!-- Wolfkin ears -->
      <path d="M112 152 L98 68 L156 122 Z" fill="${pal.earOrHorn}" stroke="#2f180c" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M116 142 L108 86 L146 124 Z" fill="${pal.earInner}" opacity="0.85"/>
      <path d="M248 152 L262 68 L204 122 Z" fill="${pal.earOrHorn}" stroke="#2f180c" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M244 142 L252 86 L214 124 Z" fill="${pal.earInner}" opacity="0.85"/>
    `;
  }
  if (species === "demonkin" || characterId === "core.vespera_ashbloom") {
    return `
      <!-- Curled Vespera horns -->
      <path d="M126 128 C96 108 76 74 102 44 C109 36 117 44 114 55 C107 72 119 96 140 112 Z" fill="${pal.earOrHorn}" stroke="#1c1110" stroke-width="2.2"/>
      <path d="M234 128 C264 108 284 74 258 44 C251 36 243 44 246 55 C253 72 241 96 220 112 Z" fill="${pal.earOrHorn}" stroke="#1c1110" stroke-width="2.2"/>
      <path d="M108 76 Q116 70 124 79" fill="none" stroke="${pal.earInner}" stroke-width="2" opacity="0.7"/>
      <path d="M252 76 Q244 70 236 79" fill="none" stroke="${pal.earInner}" stroke-width="2" opacity="0.7"/>
      <!-- Subtle tail silhouette -->
      <path d="M266 430 Q320 380 302 316 Q298 298 312 288" fill="none" stroke="${pal.earOrHorn}" stroke-width="9" stroke-linecap="round"/>
      <polygon points="312,288 326,274 322,296 306,298" fill="${pal.earOrHorn}"/>
    `;
  }
  if (species === "elf" || species === "half-elf" || characterId === "core.seren_vale") {
    return `
      <!-- Tapered elven / half-elf ears -->
      <path d="M116 196 L80 180 L114 218 Z" fill="${pal.earOrHorn}" stroke="#a68167" stroke-width="1.8"/>
      <path d="M244 196 L280 180 L246 218 Z" fill="${pal.earOrHorn}" stroke="#a68167" stroke-width="1.8"/>
    `;
  }
  return "";
}

function renderCharacterAccessory(characterId: string, pal: Palette): string {
  if (characterId === "core.vespera_ashbloom") {
    return `
      <!-- Round brass spectacles -->
      <circle cx="153" cy="202" r="21" fill="none" stroke="${pal.accent}" stroke-width="2.8" opacity="0.92"/>
      <circle cx="207" cy="202" r="21" fill="none" stroke="${pal.accent}" stroke-width="2.8" opacity="0.92"/>
      <path d="M174 201 Q180 196 186 201" fill="none" stroke="${pal.accent}" stroke-width="2.6"/>
      <line x1="120" y1="196" x2="132" y2="200" stroke="${pal.accent}" stroke-width="2.2"/>
      <line x1="228" y1="200" x2="240" y2="196" stroke="${pal.accent}" stroke-width="2.2"/>
    `;
  }
  if (characterId === "core.talia_redbrier") {
    return `
      <!-- Warm frontier courier scarf -->
      <path d="M118 296 Q180 326 242 296 L256 346 Q180 368 104 346 Z" fill="${pal.accent}" opacity="0.92"/>
      <path d="M142 332 L126 420 L158 414 L168 338 Z" fill="${pal.accent}"/>
    `;
  }
  if (characterId === "core.seren_vale") {
    return `
      <!-- Silver cloak clasp -->
      <circle cx="180" cy="322" r="10" fill="${pal.accent}" stroke="#202a30" stroke-width="2.2"/>
      <circle cx="180" cy="322" r="4" fill="#5b8fa6"/>
    `;
  }
  if (characterId === "core.asst_bram") {
    return `
      <!-- Braided dwarf beard -->
      <path d="M126 232 Q122 308 180 342 Q238 308 234 232 Q212 268 180 264 Q148 268 126 232 Z" fill="${pal.hair}"/>
      <rect x="171" y="302" width="18" height="9" rx="3" fill="${pal.accent}"/>
    `;
  }
  return "";
}

export function generatePortraitDataUrl(options: PortraitOptions): string {
  const { characterId, name, species, expression = "neutral" } = options;
  const pal = getPalette(characterId, species);
  const haloOpacity = getHaloOpacity(expression);
  const showBlush =
    expression === "blush" || expression === "flirty" || expression === "warm" || expression === "laughing";

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 480" role="img" aria-label="${name} (${expression})">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${pal.bgTop}"/>
      <stop offset="100%" stop-color="${pal.bgBot}"/>
    </linearGradient>
    <radialGradient id="lamp" cx="50%" cy="38%" r="46%">
      <stop offset="0%" stop-color="${pal.halo}" stop-opacity="${haloOpacity}"/>
      <stop offset="100%" stop-color="${pal.halo}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="cloak" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${pal.cloak}"/>
      <stop offset="100%" stop-color="${pal.cloakShade}"/>
    </linearGradient>
  </defs>

  <rect width="360" height="480" fill="url(#bg)"/>
  <circle cx="180" cy="190" r="175" fill="url(#lamp)"/>

  <!-- Subtle arch window backdrop framing Lanternford night -->
  <path d="M58 480 L58 175 A122 122 0 0 1 302 175 L302 480" fill="none" stroke="${pal.halo}" stroke-opacity="0.16" stroke-width="2"/>
  <circle cx="300" cy="96" r="18" fill="${pal.halo}" opacity="0.22"/>
  <circle cx="300" cy="96" r="8" fill="#fce4ad" opacity="0.5"/>

  <!-- Back hair volume -->
  <path d="M104 176 Q96 290 116 368 Q180 390 244 368 Q264 290 256 176 Q252 104 180 96 Q108 104 104 176 Z" fill="${pal.hair}"/>

  ${renderSpeciesMotifs(characterId, species, pal)}

  <!-- Shoulders & cloak -->
  <path d="M36 480 C44 374 88 312 180 302 C272 312 316 374 324 480 Z" fill="url(#cloak)"/>
  <path d="M132 308 Q180 344 228 308 L244 480 L116 480 Z" fill="#efe2cc" opacity="0.14"/>

  <!-- Neck -->
  <path d="M158 262 L158 314 Q180 328 202 314 L202 262 Z" fill="${pal.skinShade}"/>

  <!-- Head -->
  <path d="M118 190 C118 124 242 124 242 190 C242 248 214 278 180 282 C146 278 118 248 118 190 Z" fill="${pal.skin}"/>
  <path d="M118 190 C118 244 146 274 180 282 C164 276 132 252 129 200 Z" fill="${pal.skinShade}" opacity="0.35"/>

  <!-- Hair bangs / crown -->
  <path d="M106 184 C108 104 252 104 254 184 C236 154 214 142 194 148 C184 158 176 164 162 152 C144 140 124 154 106 184 Z" fill="${pal.hair}"/>
  <path d="M134 134 Q180 112 226 134" fill="none" stroke="${pal.hairHighlight}" stroke-width="4" stroke-linecap="round" opacity="0.6"/>

  <!-- Nose hint -->
  <path d="M180 212 L177 226 L183 228" fill="none" stroke="${pal.skinShade}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>

  ${showBlush ? `<ellipse cx="140" cy="224" rx="14" ry="7" fill="#d97268" opacity="${expression === "blush" ? "0.48" : "0.26"}"/><ellipse cx="220" cy="224" rx="14" ry="7" fill="#d97268" opacity="${expression === "blush" ? "0.48" : "0.26"}"/>` : ""}

  ${renderEyesAndBrows(expression, pal)}
  ${renderMouth(expression)}
  ${renderCharacterAccessory(characterId, pal)}

  <!-- Subtle bottom vignette for seamless card integration -->
  <linearGradient id="vig" x1="0" y1="0" x2="0" y2="1">
    <stop offset="65%" stop-color="#171310" stop-opacity="0"/>
    <stop offset="100%" stop-color="#171310" stop-opacity="0.72"/>
  </linearGradient>
  <rect width="360" height="480" fill="url(#vig)"/>
</svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function generateSceneCgDataUrl(cgKey: string, title: string): string {
  const isDawn = cgKey.toLowerCase().includes("dawn") || cgKey.toLowerCase().includes("seren");
  const skyTop = isDawn ? "#3b2c2a" : "#221a15";
  const skyMid = isDawn ? "#b5744a" : "#4b3321";
  const skyBot = isDawn ? "#f0c67e" : "#80532c";
  const safeTitle = title.replace(/[<>&"']/g, "");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 320" role="img" aria-label="${safeTitle}">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${skyTop}"/>
      <stop offset="55%" stop-color="${skyMid}"/>
      <stop offset="100%" stop-color="${skyBot}"/>
    </linearGradient>
    <radialGradient id="sun" cx="50%" cy="76%" r="36%">
      <stop offset="0%" stop-color="#ffe7b0" stop-opacity="0.9"/>
      <stop offset="100%" stop-color="#f0a84c" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="800" height="320" fill="url(#sky)"/>
  <circle cx="400" cy="230" r="220" fill="url(#sun)"/>
  <!-- Rolling horizon hills -->
  <path d="M0 230 Q160 155 340 205 T800 185 L800 320 L0 320 Z" fill="#2c2119" opacity="0.72"/>
  <!-- Great Concord arched bridge silhouette -->
  <path d="M0 245 L800 245 L800 320 L0 320 Z" fill="#1b1511"/>
  <path d="M120 320 A140 90 0 0 1 400 320" fill="${skyBot}" opacity="0.25"/>
  <path d="M400 320 A140 90 0 0 1 680 320" fill="${skyBot}" opacity="0.25"/>
  <!-- Glowing amber mana-lamps along the bridge -->
  ${[140, 270, 400, 530, 660]
    .map(
      (x) => `
    <line x1="${x}" y1="245" x2="${x}" y2="210" stroke="#18120e" stroke-width="4"/>
    <circle cx="${x}" cy="206" r="18" fill="#f0b75e" opacity="0.32"/>
    <circle cx="${x}" cy="206" r="6" fill="#ffebc0"/>
  `,
    )
    .join("")}
  <text x="28" y="294" fill="#f4ece0" font-family="Georgia, serif" font-size="18" letter-spacing="0.03em" opacity="0.9">${safeTitle}</text>
</svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
