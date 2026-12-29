import type { AvatarSampleKey } from '../types';

function toSvgDataUrl(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg.trim())}`;
}

export const SAMPLE_AVATARS: Record<
  AvatarSampleKey,
  { label: string; url: string; width: number; height: number }
> = {
  // Authentic X (Twitter) default blank profile silhouette
  default: {
    label: 'Default',
    width: 400,
    height: 400,
    url: toSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
        <rect width="400" height="400" fill="#CFD9DE"/>
        <circle cx="200" cy="148" r="68" fill="#657786"/>
        <path d="M56 384 C66 286, 128 240, 200 240 C272 240, 334 286, 344 384 L344 404 L56 404 Z" fill="#657786"/>
      </svg>
    `),
  },
  light: {
    label: 'Default',
    width: 400,
    height: 400,
    url: toSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
        <rect width="400" height="400" fill="#CFD9DE"/>
        <circle cx="200" cy="148" r="68" fill="#657786"/>
        <path d="M56 384 C66 286, 128 240, 200 240 C272 240, 334 286, 344 384 L344 404 L56 404 Z" fill="#657786"/>
      </svg>
    `),
  },
  dark: {
    label: 'Default',
    width: 400,
    height: 400,
    url: toSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
        <rect width="400" height="400" fill="#CFD9DE"/>
        <circle cx="200" cy="148" r="68" fill="#657786"/>
        <path d="M56 384 C66 286, 128 240, 200 240 C272 240, 334 286, 344 384 L344 404 L56 404 Z" fill="#657786"/>
      </svg>
    `),
  },
  photo: {
    label: 'Photo',
    width: 800,
    height: 800,
    url: toSvgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
        <defs>
          <linearGradient id="studioBg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#334155"/>
            <stop offset="55%" stop-color="#1E293B"/>
            <stop offset="100%" stop-color="#0F172A"/>
          </linearGradient>
          <radialGradient id="rimLight" cx="72%" cy="28%" r="55%">
            <stop offset="0%" stop-color="#64748B" stop-opacity="0.65"/>
            <stop offset="100%" stop-color="#0F172A" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="skinTone" x1="0.2" y1="0" x2="0.8" y2="1">
            <stop offset="0%" stop-color="#E7C2A8"/>
            <stop offset="100%" stop-color="#B98768"/>
          </linearGradient>
          <linearGradient id="jacket" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#18181B"/>
            <stop offset="100%" stop-color="#09090B"/>
          </linearGradient>
        </defs>
        <rect width="400" height="400" fill="url(#studioBg)"/>
        <rect width="400" height="400" fill="url(#rimLight)"/>
        <path d="M52 400 C62 308, 120 264, 200 264 C280 264, 338 308, 348 400 Z" fill="url(#jacket)"/>
        <path d="M164 264 L200 326 L236 264" fill="#27272A"/>
        <rect x="170" y="220" width="60" height="62" rx="22" fill="#B98768"/>
        <ellipse cx="200" cy="176" rx="64" ry="78" fill="url(#skinTone)"/>
        <path d="M134 166 C132 104, 166 78, 204 78 C244 78, 270 108, 266 168 C258 134, 238 118, 202 118 C166 118, 146 132, 134 166 Z" fill="#1C1917"/>
        <ellipse cx="136" cy="182" rx="10" ry="18" fill="#C99677"/>
        <ellipse cx="264" cy="182" rx="10" ry="18" fill="#B98768"/>
        <path d="M164 156 Q176 150 189 156" stroke="#292524" stroke-width="4.5" stroke-linecap="round" fill="none"/>
        <path d="M211 156 Q224 150 236 156" stroke="#292524" stroke-width="4.5" stroke-linecap="round" fill="none"/>
        <circle cx="177" cy="174" r="5" fill="#1C1917"/>
        <circle cx="223" cy="174" r="5" fill="#1C1917"/>
        <path d="M200 174 L196 202 Q200 206 206 204" stroke="#8C5F44" stroke-width="3" stroke-linecap="round" fill="none"/>
        <path d="M180 220 Q200 230 220 220" stroke="#7C4F38" stroke-width="3.5" stroke-linecap="round" fill="none"/>
      </svg>
    `),
  },
};

// Authentic flat neutral X default header banner (1500x500)
export const DEFAULT_BANNER_URL = toSvgDataUrl(`
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1500 500">
    <rect width="1500" height="500" fill="#333639"/>
  </svg>
`);

function makeMediaPlaceholder(
  width: number,
  height: number,
  label: string,
  dims: string,
): string {
  const shortSide = Math.min(width, height);
  const iconSize = Math.round(shortSide * 0.13);
  const pad = Math.round(shortSide * 0.055);
  const corner = Math.round(shortSide * 0.028);
  const cx = width / 2;
  const cy = height / 2 - Math.round(iconSize * 0.18);
  const labelSize = Math.max(18, Math.round(shortSide * 0.028));
  const dimsSize = Math.max(14, Math.round(shortSide * 0.021));
  const strokeW = Math.max(2, Math.round(shortSide * 0.0032));
  const iconStroke = Math.max(3, Math.round(iconSize * 0.055));

  const rx = cx - iconSize / 2;
  const ry = cy - iconSize / 2;
  const ir = Math.round(iconSize * 0.16);
  const sunX = rx + iconSize * 0.31;
  const sunY = ry + iconSize * 0.33;
  const sunR = iconSize * 0.085;

  return toSvgDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">
      <rect width="${width}" height="${height}" fill="#16181C"/>
      <rect
        x="${pad}"
        y="${pad}"
        width="${width - pad * 2}"
        height="${height - pad * 2}"
        rx="${corner}"
        fill="#1C1F24"
        stroke="#2F3336"
        stroke-width="${strokeW}"
        stroke-dasharray="${strokeW * 4} ${strokeW * 3}"
      />
      <rect
        x="${rx}"
        y="${ry}"
        width="${iconSize}"
        height="${iconSize}"
        rx="${ir}"
        fill="none"
        stroke="#6B7280"
        stroke-width="${iconStroke}"
      />
      <circle cx="${sunX}" cy="${sunY}" r="${sunR}" fill="#6B7280"/>
      <path
        d="M${rx + iconSize * 0.12} ${ry + iconSize * 0.8} L${rx + iconSize * 0.42} ${ry + iconSize * 0.52} L${rx + iconSize * 0.62} ${ry + iconSize * 0.7} L${rx + iconSize * 0.78} ${ry + iconSize * 0.55} L${rx + iconSize * 0.88} ${ry + iconSize * 0.68}"
        fill="none"
        stroke="#6B7280"
        stroke-width="${iconStroke}"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <text
        x="${cx}"
        y="${cy + iconSize * 0.88}"
        text-anchor="middle"
        fill="#A1A1AA"
        font-family="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
        font-size="${labelSize}"
        font-weight="600"
        letter-spacing="2"
      >${label}</text>
      <text
        x="${cx}"
        y="${cy + iconSize * 0.88 + dimsSize * 1.65}"
        text-anchor="middle"
        fill="#6B7280"
        font-family="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
        font-size="${dimsSize}"
        font-weight="500"
        letter-spacing="1"
      >${dims}</text>
    </svg>
  `);
}

export const SAMPLE_POST_SCREENSHOT_URL = makeMediaPlaceholder(1200, 675, 'POST MEDIA · 16:9', '1200 × 675');

export const SAMPLE_CAROUSEL_SLIDES = [
  {
    id: 'slide-sample-1',
    name: 'slide-01-1x1.svg',
    width: 1080,
    height: 1080,
    url: makeMediaPlaceholder(1080, 1080, 'SLIDE 01 · 1:1', '1080 × 1080'),
  },
  {
    id: 'slide-sample-2',
    name: 'slide-02-16x9.svg',
    width: 1600,
    height: 900,
    url: makeMediaPlaceholder(1600, 900, 'SLIDE 02 · 16:9', '1600 × 900'),
  },
  {
    id: 'slide-sample-3',
    name: 'slide-03-4x5.svg',
    width: 1080,
    height: 1350,
    url: makeMediaPlaceholder(1080, 1350, 'SLIDE 03 · 4:5', '1080 × 1350'),
  },
];

export const SAMPLE_SINGLE_MEDIA_URL = makeMediaPlaceholder(1080, 1350, 'MEDIA · 4:5', '1080 × 1350');

export const SAMPLE_ARTICLE_COVER_URL = makeMediaPlaceholder(1600, 900, 'ARTICLE COVER · 16:9', '1600 × 900');

export const SAMPLE_LINK_CARD_URL = makeMediaPlaceholder(1200, 628, 'LINK PREVIEW · 1.91:1', '1200 × 628');

/** Distinct crisp editorial avatars for OTHER people & brand accounts across feeds (never the user's own PFP). */
export const OTHER_PEOPLE_AVATARS = {
  // Sam Rivera (@founder_sam) — Reply thread parent author
  sam: toSvgDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
      <defs>
        <linearGradient id="samBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#D97706"/>
          <stop offset="100%" stop-color="#92400E"/>
        </linearGradient>
        <linearGradient id="samSkin" x1="0" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stop-color="#DDA882"/>
          <stop offset="100%" stop-color="#B97B56"/>
        </linearGradient>
      </defs>
      <rect width="200" height="200" fill="url(#samBg)"/>
      <circle cx="152" cy="44" r="56" fill="#FBBF24" fill-opacity="0.18"/>
      <path d="M24 202 C30 156, 62 134, 100 134 C138 134, 170 156, 176 202 Z" fill="#1C1917"/>
      <path d="M80 134 L100 158 L120 134" fill="#292524"/>
      <rect x="84" y="110" width="32" height="32" rx="14" fill="#B97B56"/>
      <ellipse cx="100" cy="90" rx="31" ry="37" fill="url(#samSkin)"/>
      <ellipse cx="69" cy="92" rx="5" ry="9" fill="#C48863"/>
      <ellipse cx="131" cy="92" rx="5" ry="9" fill="#B2744F"/>
      <path d="M67 84 C65 51, 82 40, 102 40 C123 40, 136 53, 133 85 C127 69, 117 61, 100 61 C83 61, 73 69, 67 84 Z" fill="#271D1A"/>
      <path d="M66 76 C64 56, 76 44, 92 42 C82 52, 76 62, 66 76 Z" fill="#3B2C26"/>
      <path d="M77 99 C79 117, 88 126, 100 126 C112 126, 121 117, 123 99 C118 109, 110 113, 100 113 C90 113, 82 109, 77 99 Z" fill="#271D1A" fill-opacity="0.32"/>
      <path d="M82 81 Q88 78 94 81" stroke="#271D1A" stroke-width="2.6" stroke-linecap="round" fill="none"/>
      <path d="M106 81 Q112 78 118 81" stroke="#271D1A" stroke-width="2.6" stroke-linecap="round" fill="none"/>
      <circle cx="88" cy="89" r="2.8" fill="#1C1917"/>
      <circle cx="112" cy="89" r="2.8" fill="#1C1917"/>
      <path d="M90 107 Q100 113 110 107" stroke="#5C3A28" stroke-width="2.4" stroke-linecap="round" fill="none"/>
    </svg>
  `),

  // Maya Lin (@mayabuilds) — Who to follow, Hover card mutual, Mobile feed
  maya: toSvgDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
      <defs>
        <linearGradient id="mayaBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#0F766E"/>
          <stop offset="100%" stop-color="#115E59"/>
        </linearGradient>
        <linearGradient id="mayaSkin" x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stop-color="#F5D6BF"/>
          <stop offset="100%" stop-color="#DCAC8C"/>
        </linearGradient>
      </defs>
      <rect width="200" height="200" fill="url(#mayaBg)"/>
      <circle cx="48" cy="48" r="58" fill="#2DD4BF" fill-opacity="0.16"/>
      <path d="M56 96 C54 50, 74 32, 100 32 C126 32, 146 50, 144 96 L148 156 L52 156 Z" fill="#141417"/>
      <path d="M26 202 C34 156, 66 136, 100 136 C134 136, 166 156, 174 202 Z" fill="#F4F4F5"/>
      <path d="M84 136 L100 154 L116 136 Z" fill="#DCAC8C"/>
      <rect x="86" y="114" width="28" height="28" rx="12" fill="#DCAC8C"/>
      <ellipse cx="100" cy="89" rx="28" ry="34" fill="url(#mayaSkin)"/>
      <path d="M70 84 C70 52, 85 40, 104 42 C121 44, 131 58, 130 82 C121 66, 111 59, 98 60 C86 61, 77 69, 70 84 Z" fill="#18181B"/>
      <path d="M81 80 Q88 77 94 80" stroke="#27272A" stroke-width="2.2" stroke-linecap="round" fill="none"/>
      <path d="M106 80 Q112 77 119 80" stroke="#27272A" stroke-width="2.2" stroke-linecap="round" fill="none"/>
      <circle cx="88" cy="88" r="2.6" fill="#18181B"/>
      <circle cx="112" cy="88" r="2.6" fill="#18181B"/>
      <path d="M91 106 Q100 112 109 106" stroke="#9A5B4C" stroke-width="2.4" stroke-linecap="round" fill="none"/>
      <circle cx="71" cy="100" r="2.6" fill="#FDE68A"/>
      <circle cx="129" cy="100" r="2.6" fill="#FDE68A"/>
    </svg>
  `),

  // Kai (Hover card mutual)
  kai: toSvgDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
      <defs>
        <linearGradient id="kaiBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#4F46E5"/>
          <stop offset="100%" stop-color="#312E81"/>
        </linearGradient>
        <linearGradient id="kaiSkin" x1="0" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stop-color="#E7C2A8"/>
          <stop offset="100%" stop-color="#C89372"/>
        </linearGradient>
      </defs>
      <rect width="200" height="200" fill="url(#kaiBg)"/>
      <path d="M24 202 C30 154, 62 134, 100 134 C138 134, 170 154, 176 202 Z" fill="#E4E4E7"/>
      <rect x="85" y="112" width="30" height="30" rx="13" fill="#C89372"/>
      <ellipse cx="100" cy="88" rx="30" ry="36" fill="url(#kaiSkin)"/>
      <path d="M68 86 C64 46, 86 36, 106 38 C128 40, 138 56, 132 88 C124 66, 114 60, 99 60 C84 60, 74 68, 68 86 Z" fill="#0F172A"/>
      <rect x="78" y="80" width="19" height="14" rx="5" fill="none" stroke="#1E1B4B" stroke-width="2.6"/>
      <rect x="103" y="80" width="19" height="14" rx="5" fill="none" stroke="#1E1B4B" stroke-width="2.6"/>
      <line x1="97" y1="86" x2="103" y2="86" stroke="#1E1B4B" stroke-width="2.6"/>
      <circle cx="88" cy="87" r="2.4" fill="#0F172A"/>
      <circle cx="112" cy="87" r="2.4" fill="#0F172A"/>
      <path d="M91 106 Q100 112 109 106" stroke="#7C4F38" stroke-width="2.3" stroke-linecap="round" fill="none"/>
    </svg>
  `),

  // Design Systems Daily (@dsdaily) — Mobile feed post
  dsDaily: toSvgDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
      <defs>
        <linearGradient id="dsBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#1E293B"/>
          <stop offset="100%" stop-color="#0F172A"/>
        </linearGradient>
      </defs>
      <rect width="200" height="200" fill="url(#dsBg)"/>
      <rect x="44" y="44" width="50" height="50" rx="12" fill="#38BDF8"/>
      <rect x="106" y="44" width="50" height="50" rx="25" fill="#FAFAFA"/>
      <rect x="44" y="106" width="50" height="50" rx="25" fill="#FAFAFA" fill-opacity="0.28"/>
      <rect x="106" y="106" width="50" height="50" rx="12" fill="#0EA5E9" fill-opacity="0.85"/>
    </svg>
  `),

  // Type Systems (@typesystems) — Who to follow
  typeSystems: toSvgDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
      <rect width="200" height="200" fill="#1E3A8A"/>
      <circle cx="160" cy="40" r="64" fill="#60A5FA" fill-opacity="0.18"/>
      <text x="100" y="128" text-anchor="middle" fill="#FAFAFA" font-family="Georgia, 'Times New Roman', serif" font-size="92" font-weight="700" letter-spacing="-4">Aa</text>
      <line x1="46" y1="146" x2="154" y2="146" stroke="#93C5FD" stroke-width="3" stroke-linecap="round"/>
    </svg>
  `),
};

// XStage Spec (@xstagespec) — Verified gold squircle brand avatar for Quote Post
export const SAMPLE_QUOTE_AVATAR_URL = toSvgDataUrl(`
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
    <defs>
      <linearGradient id="xsSpecBg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#18181B"/>
        <stop offset="100%" stop-color="#09090B"/>
      </linearGradient>
    </defs>
    <rect width="200" height="200" fill="url(#xsSpecBg)"/>
    <rect x="34" y="34" width="132" height="132" rx="22" fill="none" stroke="#E8B931" stroke-width="8"/>
    <path d="M68 68 L132 132 M132 68 L68 132" stroke="#FAFAFA" stroke-width="14" stroke-linecap="round"/>
    <circle cx="100" cy="100" r="14" fill="#09090B" stroke="#E8B931" stroke-width="6"/>
  </svg>
`);


