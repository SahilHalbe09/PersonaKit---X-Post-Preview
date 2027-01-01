import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  GalleryHorizontalEnd,
  LayoutGrid,
  Moon,
  Scan,
  Search,
  Sun,
  Sunset,
} from 'lucide-react';
import type {
  MediaAssetState,
  PostStudioState,
  ProfileIdentity,
  SampleContent,
  XTheme,
} from '../../types';
import type { AppThemePreference, ResolvedAppTheme } from '../../hooks/useAppTheme';
import { isMacPlatform } from '../../hooks/useStudioHistory';
import {
  formatBindingParts,
  loadRecentCommandIds,
  recordRecentCommandId,
  type StudioCommand,
} from '../../utils/shortcuts';
import { CommandPalette } from '../canvas/CommandPalette';
import { SegmentedControl } from '../ui/Controls';
import { ScaledDesktopFrame } from '../ui/ScaledDesktopFrame';
import { DesktopPostColumn } from './PostFormatScreens';
import { DesktopProfileScreen, MobileProfileScreen } from './XScreens';

interface LandingPageProps {
  media: MediaAssetState;
  identity: ProfileIdentity;
  content: SampleContent;
  postState: PostStudioState;
  initialTheme: XTheme;
  appThemePref: AppThemePreference;
  resolvedAppTheme: ResolvedAppTheme;
  onSetAppTheme: (pref: AppThemePreference) => void;
  onToggleAppTheme: () => void;
  onOpenStudio: () => void;
  onOpenPosts: () => void;
  onGoHome: () => void;
}

const CAPABILITIES = [
  {
    icon: LayoutGrid,
    title: 'Every real surface',
    description:
      'Check profile headers, mobile corner overlays, feed threads, DMs, hover cards, and 24px micro-scale clarity at once.',
  },
  {
    icon: GalleryHorizontalEnd,
    title: '2026 post formats',
    description:
      'Preview swipeable carousels, real crop boundaries, X Articles, and iOS Liquid Glass bar overlap before posting.',
  },
  {
    icon: Scan,
    title: 'Safe zones & export',
    description:
      'Catch cropped text, low edge contrast on dark themes, and export crisp 2x PNG boards in one click.',
  },
] as const;

export function LandingPage({
  media,
  identity,
  content,
  postState,
  initialTheme,
  appThemePref,
  resolvedAppTheme,
  onSetAppTheme,
  onToggleAppTheme,
  onOpenStudio,
  onOpenPosts,
  onGoHome,
}: LandingPageProps) {
  const isMac = useMemo(() => isMacPlatform(), []);
  const [previewTheme, setPreviewTheme] = useState<XTheme>(initialTheme);
  const [heroSlideIndex, setHeroSlideIndex] = useState(0);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [recentCommandIds, setRecentCommandIds] = useState<string[]>(() => loadRecentCommandIds());

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing || e.keyCode === 229) return;
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (!e.repeat) setPaletteOpen((open) => !open);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && !e.altKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        if (!e.repeat) onToggleAppTheme();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onToggleAppTheme]);

  const landingCommands = useMemo<StudioCommand[]>(
    () => [
      {
        id: 'landing-open-studio',
        label: 'Open Studio',
        category: 'Navigation',
        aliases: ['canvas', 'workspace', 'profile', 'editor'],
        run: () => onOpenStudio(),
      },
      {
        id: 'landing-open-posts',
        label: 'Preview 2026 Posts',
        category: 'Navigation',
        aliases: ['carousel', 'article', 'liquid glass', 'posts'],
        run: () => onOpenPosts(),
      },
      {
        id: 'toggle-app-theme',
        label: 'Toggle App Theme',
        category: 'View',
        binding: { key: 'l', mod: true, shift: true },
        aliases: ['appearance', 'light mode', 'dark mode', 'ui theme'],
        status: resolvedAppTheme === 'light' ? 'Light' : 'Dark',
        run: () => onToggleAppTheme(),
      },
      {
        id: 'app-theme-light',
        label: 'App Theme: Light',
        category: 'View',
        aliases: ['appearance', 'light mode', 'dark mode', 'ui theme'],
        status: appThemePref === 'light' ? 'Active' : undefined,
        run: () => onSetAppTheme('light'),
      },
      {
        id: 'app-theme-dark',
        label: 'App Theme: Dark',
        category: 'View',
        aliases: ['appearance', 'light mode', 'dark mode', 'ui theme'],
        status: appThemePref === 'dark' ? 'Active' : undefined,
        run: () => onSetAppTheme('dark'),
      },
      {
        id: 'app-theme-system',
        label: 'App Theme: System',
        category: 'View',
        aliases: ['appearance', 'light mode', 'dark mode', 'ui theme', 'auto'],
        status: appThemePref === 'system' ? 'Active' : undefined,
        run: () => onSetAppTheme('system'),
      },
      {
        id: 'landing-theme-light',
        label: 'X Theme: Light',
        category: 'View',
        aliases: ['white', 'day', 'preview theme'],
        status: previewTheme === 'light' ? 'Active' : undefined,
        run: () => setPreviewTheme('light'),
      },
      {
        id: 'landing-theme-dim',
        label: 'X Theme: Dim',
        category: 'View',
        aliases: ['slate', 'blue', 'preview theme'],
        status: previewTheme === 'dim' ? 'Active' : undefined,
        run: () => setPreviewTheme('dim'),
      },
      {
        id: 'landing-theme-dark',
        label: 'X Theme: Lights Out',
        category: 'View',
        aliases: ['dark', 'black', 'oled', 'preview theme'],
        status: previewTheme === 'dark' ? 'Active' : undefined,
        run: () => setPreviewTheme('dark'),
      },
    ],
    [
      appThemePref,
      onOpenPosts,
      onOpenStudio,
      onSetAppTheme,
      onToggleAppTheme,
      previewTheme,
      resolvedAppTheme,
    ]
  );

  // Keep the hero carousel card locked to the 2026 swipeable carousel format while reflecting live user assets.
  const heroPostState = useMemo<PostStudioState>(
    () => ({
      ...postState,
      format: 'carousel',
      carouselMode: 'carousel-2026',
      activeSlideIndex: Math.min(heroSlideIndex, Math.max(0, postState.carouselSlides.length - 1)),
      showMoreExpanded: false,
    }),
    [postState, heroSlideIndex],
  );

  const handleHeroPostChange = (patch: Partial<PostStudioState>) => {
    if (typeof patch.activeSlideIndex === 'number') {
      setHeroSlideIndex(patch.activeSlideIndex);
    }
  };

  return (
    <div
      className="min-h-screen w-full text-[var(--xs-text)]"
      style={{
        backgroundColor: 'var(--xs-landing-bg)',
        backgroundImage: 'radial-gradient(var(--xs-dot) 1px, transparent 1px)',
        backgroundSize: '20px 20px',
      }}
    >
      {/* TOP BAR (56px, max-w 1120px centered) */}
      <header
        className="sticky top-0 z-40 h-[56px] w-full border-b border-[var(--xs-border)] backdrop-blur-md"
        style={{ backgroundColor: 'var(--xs-header-bg)' }}
      >
        <div className="mx-auto flex h-full w-full max-w-[1120px] items-center justify-between px-4 sm:px-6">
          <button
            type="button"
            onClick={onGoHome}
            className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap text-left transition-opacity duration-150 hover:opacity-85 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--xs-border-strong)]"
            aria-label="XStage home"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-[6px] bg-[var(--xs-cta-bg)] text-[var(--xs-cta-text)]">
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
                <path
                  d="M4 4 L20 20 M20 4 L4 20"
                  stroke="currentColor"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <span className="xs-ui-title text-[var(--xs-text)]">XStage</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              data-export-ignore="true"
              onClick={onToggleAppTheme}
              aria-label={
                resolvedAppTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
              }
              title={
                resolvedAppTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
              }
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--xs-border)] bg-[var(--xs-hud-bg)] text-[var(--xs-text-secondary)] transition-colors duration-150 hover:border-[var(--xs-border-strong)] hover:text-[var(--xs-text)]"
            >
              {resolvedAppTheme === 'dark' ? (
                <Sun className="h-[15px] w-[15px]" strokeWidth={1.5} />
              ) : (
                <Moon className="h-[15px] w-[15px]" strokeWidth={1.5} />
              )}
            </button>

            <button
              type="button"
              data-export-ignore="true"
              onClick={() => setPaletteOpen(true)}
              aria-label="Open Command Palette"
              title={`Command Palette (${isMac ? '⌘K' : 'Ctrl K'})`}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--xs-border)] bg-[var(--xs-hud-bg)] px-2.5 text-[var(--xs-text-secondary)] transition-colors duration-150 hover:border-[var(--xs-border-strong)] hover:text-[var(--xs-text)]"
            >
              <Search className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span className="hidden items-center gap-0.5 sm:inline-flex">
                {formatBindingParts({ key: 'k', mod: true }, isMac).map((part) => (
                  <kbd
                    key={part}
                    className="font-mono text-[10px] font-medium tabular-nums text-[var(--xs-text-secondary)]"
                  >
                    {part}
                  </kbd>
                ))}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenStudio}
              className="xs-ui-label inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--xs-cta-bg)] px-3.5 text-[var(--xs-cta-text)] transition-colors duration-150 hover:bg-[var(--xs-cta-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--xs-border-focus)]"
            >
              <span>Open Studio</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </header>

      <main className="w-full px-4 sm:px-6">
        {/* SECTION 1: HERO + LIVE INTERACTIVE PREVIEW WINDOW */}
        <section className="mx-auto flex w-full max-w-[1040px] flex-col items-center pt-[64px] pb-16 sm:pt-[84px] sm:pb-20">
          <h1 className="xs-hero-h1 max-w-[18ch] text-center text-[var(--xs-text)]">
            Preview your X identity before it goes live.
          </h1>

          <p className="xs-hero-sub mt-5 max-w-[54ch] text-center">
            Upload your avatar and banner once. Inspect desktop, mobile, DMs, and 2026 post formats across Light, Dim, and Dark.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onOpenStudio}
              className="xs-ui-label inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-[10px] bg-[var(--xs-cta-bg)] px-5 text-[var(--xs-cta-text)] transition-colors duration-150 hover:bg-[var(--xs-cta-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--xs-border-focus)]"
            >
              <span>Open Studio</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>

            <button
              type="button"
              onClick={onOpenPosts}
              className="xs-ui-label inline-flex h-10 shrink-0 items-center whitespace-nowrap rounded-[10px] border border-[var(--xs-border)] bg-[var(--xs-surface)] px-5 text-[var(--xs-text-body)] transition-colors duration-150 hover:border-[var(--xs-border-strong)] hover:bg-[var(--xs-hover-solid)] hover:text-[var(--xs-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--xs-border-strong)]"
            >
              Preview 2026 Posts
            </button>
          </div>

          <p className="xs-mono-tech mt-4 text-center text-[var(--xs-text-muted)]">
            No sign-up · Runs locally in your browser · 2x PNG export
          </p>

          {/* Live Interactive Hero Preview Window */}
          <div
            className="mt-12 w-full overflow-hidden rounded-[16px] border border-[var(--xs-border)] bg-[var(--xs-surface)]"
            style={{ boxShadow: 'var(--xs-shadow-hud)' }}
          >
            {/* Window Top Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--xs-border)] bg-[var(--xs-surface-sunken)] px-3.5 py-2.5 sm:px-4">
              <div className="flex items-center gap-2.5">
                <span className="xs-ui-caption hidden font-medium text-[var(--xs-text-muted)] sm:inline">
                  X theme
                </span>
                <SegmentedControl<XTheme>
                  ariaLabel="X theme"
                  size="xs"
                  value={previewTheme}
                  onChange={setPreviewTheme}
                  options={[
                    { value: 'light', label: 'Light', title: 'X theme: Light', icon: <Sun className="h-3.5 w-3.5" strokeWidth={1.5} /> },
                    { value: 'dim', label: 'Dim', title: 'X theme: Dim', icon: <Sunset className="h-3.5 w-3.5" strokeWidth={1.5} /> },
                    { value: 'dark', label: 'Dark', title: 'X theme: Lights Out', icon: <Moon className="h-3.5 w-3.5" strokeWidth={1.5} /> },
                  ]}
                />
              </div>

              <button
                type="button"
                onClick={onOpenStudio}
                className="xs-ui-caption inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-medium text-[var(--xs-text-secondary)] transition-colors duration-150 hover:text-[var(--xs-text)]"
              >
                <span>Customize in Studio</span>
                <ArrowRight className="h-3 w-3" strokeWidth={1.75} />
              </button>
            </div>

            {/* Side-by-Side Live Mockups */}
            <div className="grid grid-cols-1 items-start gap-5 bg-[var(--xs-canvas)] p-4 sm:p-5 md:grid-cols-2 lg:grid-cols-[1.32fr_0.82fr_1.16fr]">
              {/* Desktop Profile */}
              <div className="flex min-w-0 flex-col gap-2">
                <span className="xs-ui-caption font-medium text-[var(--xs-text-muted)]">
                  Desktop profile
                </span>
                <div
                  className="overflow-hidden rounded-[12px] border border-[var(--xs-border)] bg-[var(--xs-surface-sunken)]"
                  style={{ boxShadow: 'var(--xs-frame-edge)' }}
                >
                  <ScaledDesktopFrame targetWidth={600}>
                    <DesktopProfileScreen
                      media={media}
                      identity={identity}
                      content={content}
                      theme={previewTheme}
                      showSafeZones={false}
                    />
                  </ScaledDesktopFrame>
                </div>
              </div>

              {/* Mobile iOS Profile */}
              <div className="flex min-w-0 flex-col gap-2">
                <span className="xs-ui-caption font-medium text-[var(--xs-text-muted)]">
                  Mobile profile
                </span>
                <div className="flex justify-center">
                  <ScaledDesktopFrame targetWidth={390}>
                    <MobileProfileScreen
                      media={media}
                      identity={identity}
                      content={content}
                      theme={previewTheme}
                      showSafeZones={false}
                    />
                  </ScaledDesktopFrame>
                </div>
              </div>

              {/* 2026 Swipeable Carousel Post */}
              <div className="flex min-w-0 flex-col gap-2 md:col-span-2 lg:col-span-1">
                <span className="xs-ui-caption font-medium text-[var(--xs-text-muted)]">
                  2026 carousel post
                </span>
                <ScaledDesktopFrame targetWidth={600}>
                  <DesktopPostColumn
                    media={media}
                    identity={identity}
                    postState={heroPostState}
                    theme={previewTheme}
                    showSafeZones={false}
                    onPostChange={handleHeroPostChange}
                  />
                </ScaledDesktopFrame>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: COMPACT 3-CARD CAPABILITY STRIP */}
        <section className="mx-auto w-full max-w-[1040px] pb-16 sm:pb-20">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {CAPABILITIES.map(({ icon: Icon, title, description }) => (
              <div
                key={title}
                className="flex flex-col rounded-xl border border-[var(--xs-border)] bg-[var(--xs-surface)] p-5"
              >
                <Icon className="h-4 w-4 text-[var(--xs-text)]" strokeWidth={1.5} />
                <h2 className="xs-ui-title mt-3.5 text-[var(--xs-text)]">{title}</h2>
                <p className="xs-ui-body mt-1.5 text-[var(--xs-text-secondary)]">{description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* SECTION 3: MINIMAL FOOTER CTA & QUIET FOOTER */}
        <section className="mx-auto w-full max-w-[1040px] border-t border-[var(--xs-border)] py-14">
          <div className="flex flex-col items-center justify-center gap-4 text-center">
            <h2 className="text-[20px] font-semibold leading-tight tracking-[-0.02em] text-[var(--xs-text)]">
              Check your setup in 30 seconds.
            </h2>
            <button
              type="button"
              onClick={onOpenStudio}
              className="xs-ui-label inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-[10px] bg-[var(--xs-cta-bg)] px-5 text-[var(--xs-cta-text)] transition-colors duration-150 hover:bg-[var(--xs-cta-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--xs-border-focus)]"
            >
              <span>Open Studio</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>
        </section>
      </main>

      <footer className="w-full px-4 sm:px-6">
        <div className="mx-auto flex w-full max-w-[1040px] flex-col gap-2 border-t border-[var(--xs-border)] py-6 sm:flex-row sm:items-center sm:justify-between">
          <span className="xs-ui-caption font-medium text-[var(--xs-text-muted)]">XStage</span>
          <span className="xs-ui-caption text-[var(--xs-text-muted)]">
            100% client-side · Images never leave your browser
          </span>
        </div>
      </footer>

      <CommandPalette
        open={paletteOpen}
        commands={landingCommands}
        recentIds={recentCommandIds}
        isMac={isMac}
        onClose={() => setPaletteOpen(false)}
        onExecute={(cmd) => {
          setRecentCommandIds(recordRecentCommandId(cmd.id));
          cmd.run();
        }}
      />
    </div>
  );
}
