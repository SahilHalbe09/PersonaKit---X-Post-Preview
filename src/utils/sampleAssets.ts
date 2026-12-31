import type { AvatarSampleKey } from '../types';

function toSvgDataUrl(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg.trim())}`;
}

/**
 * Local, CORS-safe high-resolution rasterized starter assets (stored in /public/assets/demo/).
 * Every image decodes cleanly for 2x–4x PNG exports and returns real RGB pixel luminance
 * values inside the offscreen-canvas edge-contrast checker.
 */
export const SAMPLE_AVATARS: Record<
  AvatarSampleKey,
  { label: string; url: string; width: number; height: number }
> = {
  // Minimalist brushed-aluminum aperture mark on deep matte charcoal (#101418 outer edge)
  // Passes strongly on Light (18.4:1), flags low edge contrast on Dim (1.12) & Lights Out (1.14).
  default: {
    label: 'Mark',
    width: 800,
    height: 800,
    url: '/assets/demo/pfp-default.png',
  },
  light: {
    label: 'Mark',
    width: 800,
    height: 800,
    url: '/assets/demo/pfp-default.png',
  },
  dark: {
    label: 'Mark',
    width: 800,
    height: 800,
    url: '/assets/demo/pfp-default.png',
  },
  // Editorial founder studio portrait on dark slate backdrop (#11191B outer edge)
  photo: {
    label: 'Photo',
    width: 800,
    height: 800,
    url: '/assets/demo/pfp-photo.png',
  },
};

/** High-contrast light-ring variant (#E8EBEF outer edge) used in Compare Board contrast checks. */
export const SAMPLE_AVATAR_LIGHT_RING_URL = '/assets/demo/pfp-light-ring.png';

/** Exact 1500×500 (3:1) dark studio header banner composed around real X safe zones. */
export const DEFAULT_BANNER_URL = '/assets/demo/banner-default.png';

/** Exact 1200×675 (16:9) feed post media asset. */
export const SAMPLE_POST_SCREENSHOT_URL = '/assets/demo/post-media-16x9.png';

/**
 * 4 cohesive editorial carousel slides demonstrating 2026 X carousel mechanics:
 * - Slide 01 (1:1): Uncropped cover slide, sets up the peek edge for Slide 02.
 * - Slide 02 (16:9): Intentionally triggers iOS 20:17 side-crop warning (~17% trimmed).
 * - Slide 03 (4:5): Vertical optimal ratio with bottom caption for Liquid Glass clearance test.
 * - Slide 04 (1:1): Crisp 4-point pre-launch summary checklist.
 */
export const SAMPLE_CAROUSEL_SLIDES = [
  {
    id: 'slide-sample-1',
    name: 'fieldwork-slide-01-1x1.png',
    width: 1080,
    height: 1080,
    url: '/assets/demo/slide-01-1x1.png',
  },
  {
    id: 'slide-sample-2',
    name: 'fieldwork-slide-02-16x9.png',
    width: 1600,
    height: 900,
    url: '/assets/demo/slide-02-16x9.png',
  },
  {
    id: 'slide-sample-3',
    name: 'fieldwork-slide-03-4x5.png',
    width: 1080,
    height: 1350,
    url: '/assets/demo/slide-03-4x5.png',
  },
  {
    id: 'slide-sample-4',
    name: 'fieldwork-slide-04-1x1.png',
    width: 1080,
    height: 1080,
    url: '/assets/demo/slide-04-1x1.png',
  },
];

/** Exact 1080×1350 (4:5) vertical studio desk photograph with caption clearance. */
export const SAMPLE_SINGLE_MEDIA_URL = '/assets/demo/single-media-4x5.png';

/** Exact 1600×900 (16:9) bespoke editorial cover for the long-form X Article card & Reader View. */
export const SAMPLE_ARTICLE_COVER_URL = '/assets/demo/article-cover-16x9.png';

/** Exact 1200×628 (1.91:1) Open Graph link preview artwork. */
export const SAMPLE_LINK_CARD_URL = '/assets/demo/link-og-191x1.png';

/** Cohesive rasterized brand avatar for Fieldwork Notes (@fieldworkui) in Quote Post. */
export const SAMPLE_QUOTE_AVATAR_URL = '/assets/demo/pfp-default.png';

/** Distinct crisp avatars for OTHER people & accounts across feed/thread mockups. */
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
