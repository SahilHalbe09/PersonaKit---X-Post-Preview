import {
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  AlertTriangle,
  Check,
  ImagePlus,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AvatarSampleKey,
  InspectorTab,
  MediaAssetState,
  ProfileIdentity,
  SampleContent,
  VerifiedBadgeType,
} from '../../types';
import type { EdgeDiagnostics } from '../../utils/contrastChecker';
import { SAMPLE_AVATARS } from '../../utils/sampleAssets';
import { SegmentedControl, SliderRow } from '../ui/Controls';

interface InspectorPanelProps {
  media: MediaAssetState;
  identity: ProfileIdentity;
  content: SampleContent;
  diagnostics: EdgeDiagnostics;
  activeTab?: InspectorTab;
  onTabChange?: (tab: InspectorTab) => void;
  onMediaChange: (patch: Partial<MediaAssetState>) => void;
  onIdentityChange: (patch: Partial<ProfileIdentity>) => void;
  onContentChange: (patch: Partial<SampleContent>) => void;
  onUploadPfp: (file: File) => void;
  onUploadBanner: (file: File) => void;
  onUploadPostImage: (file: File) => void;
  onSelectSampleAvatar: (key: AvatarSampleKey) => void;
  onRevertPfp: () => void;
  onRevertBanner: () => void;
  onRemovePostImage: () => void;
  onResetIdentity: () => void;
  onResetContent: () => void;
}

export function InspectorPanel({
  media,
  identity,
  content,
  diagnostics,
  activeTab,
  onTabChange,
  onMediaChange,
  onIdentityChange,
  onContentChange,
  onUploadPfp,
  onUploadBanner,
  onUploadPostImage,
  onSelectSampleAvatar,
  onRevertPfp,
  onRevertBanner,
  onRemovePostImage,
  onResetIdentity,
  onResetContent,
}: InspectorPanelProps) {
  const [internalTab, setInternalTab] = useState<InspectorTab>('media');
  const tab = activeTab ?? internalTab;
  const setTab = (next: InspectorTab) => {
    setInternalTab(next);
    onTabChange?.(next);
  };

  const [pfpDragOver, setPfpDragOver] = useState(false);
  const [bannerDragOver, setBannerDragOver] = useState(false);
  const [panDragging, setPanDragging] = useState(false);
  const [bioFocused, setBioFocused] = useState(false);
  const panOrigin = useRef<{ x: number; y: number; px: number; py: number } | null>(null);

  const pfpInputRef = useRef<HTMLInputElement | null>(null);
  const bannerInputRef = useRef<HTMLInputElement | null>(null);
  const postInputRef = useRef<HTMLInputElement | null>(null);

  const handleDrop = (
    e: DragEvent<HTMLElement>,
    cb: (f: File) => void,
    setOver: (b: boolean) => void
  ) => {
    e.preventDefault();
    e.stopPropagation();
    setOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) cb(file);
  };

  const onPanDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setPanDragging(true);
    panOrigin.current = { x: e.clientX, y: e.clientY, px: media.pfpPanX, py: media.pfpPanY };
  };

  const onPanMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!panOrigin.current) return;
    const dx = ((e.clientX - panOrigin.current.x) / 56) * 50;
    const dy = ((e.clientY - panOrigin.current.y) / 56) * 50;
    onMediaChange({
      pfpPanX: Math.max(-45, Math.min(45, Math.round(panOrigin.current.px + dx))),
      pfpPanY: Math.max(-45, Math.min(45, Math.round(panOrigin.current.py + dy))),
    });
  };

  const onPanUp = () => {
    panOrigin.current = null;
    setPanDragging(false);
  };

  const bannerRatio = media.bannerHeight > 0 ? media.bannerWidth / media.bannerHeight : 3;
  const isBannerResLow = media.bannerIsCustom && (media.bannerWidth < 1500 || media.bannerHeight < 500);
  const isBannerRatioOff = media.bannerIsCustom && Math.abs(bannerRatio - 3) > 0.25;
  const isGold = identity.verified === 'gold';

  const contrastPills = [
    { key: 'Light', res: diagnostics.light },
    { key: 'Dim', res: diagnostics.dim },
    { key: 'Dark', res: diagnostics.dark },
  ];

  return (
    <aside className="flex h-full w-full flex-col border-r border-[#1C1C20] bg-[#0C0C0E] lg:w-[300px] lg:shrink-0">
      {/* Pinned 3-tab switcher */}
      <div className="shrink-0 border-b border-[#1C1C20] px-4 py-3">
        <SegmentedControl<InspectorTab>
          fullWidth
          size="xs"
          ariaLabel="Inspector section"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'media', label: 'Media' },
            { value: 'profile', label: 'Profile' },
            { value: 'copy', label: 'Copy' },
          ]}
        />
      </div>

      {/* Scrollable panel content */}
      <div className="xs-scroll min-h-0 flex-1 overflow-y-auto px-4 py-4">
        {tab === 'media' && (
          <div className="space-y-5">
            {/* Avatar */}
            <section
              onDragOver={(e) => {
                e.preventDefault();
                setPfpDragOver(true);
              }}
              onDragLeave={() => setPfpDragOver(false)}
              onDrop={(e) => handleDrop(e, onUploadPfp, setPfpDragOver)}
              className={`space-y-3 rounded-[10px] transition-colors duration-150 ${
                pfpDragOver ? 'bg-[#121215] ring-1 ring-dashed ring-[#52525B]' : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-medium text-[#FAFAFA]">Avatar</span>
                <span className="font-mono text-[10px] text-[#52525B]">1:1</span>
              </div>

              <div className="flex items-center gap-3">
                <div
                  onPointerDown={onPanDown}
                  onPointerMove={onPanMove}
                  onPointerUp={onPanUp}
                  onPointerCancel={onPanUp}
                  title="Drag to pan"
                  className={`relative h-14 w-14 shrink-0 overflow-hidden border border-[#222227] bg-[#09090B] touch-none transition-all duration-150 ${
                    panDragging ? 'cursor-grabbing border-[#52525B]' : 'cursor-grab hover:border-[#3F3F46]'
                  }`}
                  style={{ borderRadius: isGold ? 10 : '9999px' }}
                >
                  <img
                    src={media.pfpUrl}
                    alt="Avatar preview"
                    referrerPolicy="no-referrer"
                    className="pointer-events-none h-full w-full object-cover"
                    style={{
                      transform: `translate(${media.pfpPanX}%, ${media.pfpPanY}%) scale(${media.pfpZoom})`,
                    }}
                  />
                </div>

                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => pfpInputRef.current?.click()}
                      className="inline-flex h-7 flex-1 items-center justify-center gap-1.5 rounded-[8px] border border-[#222227] bg-[#121215] px-2.5 text-[11px] font-medium text-[#FAFAFA] transition-colors duration-150 hover:border-[#3F3F46] hover:bg-[#17171B]"
                    >
                      <Upload className="h-3 w-3 text-[#A1A1AA]" strokeWidth={1.5} />
                      <span>Replace</span>
                    </button>
                    <button
                      type="button"
                      onClick={onRevertPfp}
                      title="Reset avatar to default"
                      className="inline-flex h-7 items-center gap-1 rounded-[8px] px-2 text-[11px] text-[#71717A] transition-colors duration-150 hover:bg-[#121215] hover:text-[#FAFAFA]"
                    >
                      <RotateCcw className="h-3 w-3" strokeWidth={1.5} />
                      <span>Reset</span>
                    </button>
                  </div>

                  {/* Quick sample toggle */}
                  <SegmentedControl<AvatarSampleKey>
                    fullWidth
                    size="xs"
                    ariaLabel="Sample avatar"
                    value={media.pfpSample === 'custom' ? 'default' : media.pfpSample === 'photo' ? 'photo' : 'default'}
                    onChange={(k) => onSelectSampleAvatar(k)}
                    options={[
                      { value: 'default', label: SAMPLE_AVATARS.default.label },
                      { value: 'photo', label: SAMPLE_AVATARS.photo.label },
                    ]}
                  />
                </div>
              </div>

              <input
                ref={pfpInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                className="hidden"
                onChange={(e: ChangeEvent<HTMLInputElement>) => {
                  const f = e.target.files?.[0];
                  if (f) onUploadPfp(f);
                  e.target.value = '';
                }}
              />

              {/* Compact 1-line contrast pills */}
              <div className="flex items-center gap-1.5">
                {contrastPills.map((item) => {
                  const isLow = item.res.status === 'low';
                  return (
                    <span
                      key={item.key}
                      title={`${item.key}: ${item.res.label} (${item.res.ratio.toFixed(1)}:1 vs edge ${diagnostics.edgeHex})`}
                      className={`inline-flex flex-1 items-center justify-center gap-1 rounded-[6px] border py-1 text-[10px] font-medium transition-colors duration-150 ${
                        isLow
                          ? 'border-amber-500/25 bg-amber-500/10 text-amber-400'
                          : 'border-[#1C1C20] bg-[#121215] text-[#A1A1AA]'
                      }`}
                    >
                      <span>{item.key}</span>
                      {isLow ? (
                        <AlertTriangle className="h-2.5 w-2.5" strokeWidth={1.75} />
                      ) : (
                        <Check className="h-2.5 w-2.5 text-emerald-500/90" strokeWidth={2} />
                      )}
                    </span>
                  );
                })}
              </div>

              {/* Slim framing sliders */}
              <div className="space-y-2.5 pt-1">
                <SliderRow
                  label="Zoom"
                  value={media.pfpZoom}
                  min={1}
                  max={2}
                  step={0.02}
                  displayValue={`${Math.round(media.pfpZoom * 100)}%`}
                  onChange={(pfpZoom) => onMediaChange({ pfpZoom })}
                  onReset={media.pfpZoom !== 1 ? () => onMediaChange({ pfpZoom: 1 }) : undefined}
                />
                <div className="grid grid-cols-2 gap-3">
                  <SliderRow
                    label="X"
                    value={media.pfpPanX}
                    min={-45}
                    max={45}
                    step={1}
                    displayValue={`${media.pfpPanX}%`}
                    onChange={(pfpPanX) => onMediaChange({ pfpPanX })}
                  />
                  <SliderRow
                    label="Y"
                    value={media.pfpPanY}
                    min={-45}
                    max={45}
                    step={1}
                    displayValue={`${media.pfpPanY}%`}
                    onChange={(pfpPanY) => onMediaChange({ pfpPanY })}
                  />
                </div>
              </div>
            </section>

            <div className="h-px bg-[#1C1C20]" />

            {/* Banner */}
            <section
              onDragOver={(e) => {
                e.preventDefault();
                setBannerDragOver(true);
              }}
              onDragLeave={() => setBannerDragOver(false)}
              onDrop={(e) => handleDrop(e, onUploadBanner, setBannerDragOver)}
              className="space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-[12px] font-medium text-[#FAFAFA]">Banner</span>
                  {(isBannerResLow || isBannerRatioOff) && (
                    <span
                      title={`${media.bannerWidth}×${media.bannerHeight} (${bannerRatio.toFixed(2)}:1)`}
                      className="inline-flex items-center gap-1 text-[10px] text-amber-400"
                    >
                      <AlertTriangle className="h-2.5 w-2.5" strokeWidth={1.75} />
                      {isBannerResLow ? 'Low res' : `${bannerRatio.toFixed(1)}:1`}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onRevertBanner}
                  title="Reset banner to default"
                  className="inline-flex items-center gap-1 text-[11px] text-[#71717A] transition-colors duration-150 hover:text-[#FAFAFA]"
                >
                  <RotateCcw className="h-3 w-3" strokeWidth={1.5} />
                  <span>Reset</span>
                </button>
              </div>

              <div
                onClick={() => bannerInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    bannerInputRef.current?.click();
                  }
                }}
                className={`group relative aspect-[3/1] w-full cursor-pointer overflow-hidden rounded-[8px] border bg-[#09090B] transition-colors duration-150 ${
                  bannerDragOver
                    ? 'border-dashed border-[#FAFAFA]'
                    : 'border-[#222227] hover:border-[#3F3F46]'
                }`}
              >
                <img
                  src={media.bannerUrl}
                  alt="Banner preview"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                  style={{
                    transform: `translate(${media.bannerPanX}%, ${media.bannerPanY}%) scale(${media.bannerZoom})`,
                  }}
                />
                <div className="absolute inset-0 flex items-center justify-center gap-1.5 bg-black/55 opacity-0 backdrop-blur-[2px] transition-opacity duration-150 group-hover:opacity-100">
                  <span className="inline-flex items-center gap-1 rounded-[6px] bg-[#FAFAFA] px-2.5 py-1 text-[11px] font-medium text-[#09090B]">
                    <Upload className="h-3 w-3" strokeWidth={1.75} />
                    Replace
                  </span>
                </div>
                {!media.bannerIsCustom && (
                  <span className="pointer-events-none absolute right-2 bottom-1.5 font-mono text-[9px] text-white/40 group-hover:opacity-0">
                    3:1
                  </span>
                )}
              </div>

              <input
                ref={bannerInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e: ChangeEvent<HTMLInputElement>) => {
                  const f = e.target.files?.[0];
                  if (f) onUploadBanner(f);
                  e.target.value = '';
                }}
              />

              <div className="space-y-2.5 pt-0.5">
                <SliderRow
                  label="Zoom"
                  value={media.bannerZoom}
                  min={1}
                  max={2}
                  step={0.02}
                  displayValue={`${Math.round(media.bannerZoom * 100)}%`}
                  onChange={(bannerZoom) => onMediaChange({ bannerZoom })}
                  onReset={media.bannerZoom !== 1 ? () => onMediaChange({ bannerZoom: 1 }) : undefined}
                />
                <div className="grid grid-cols-2 gap-3">
                  <SliderRow
                    label="X"
                    value={media.bannerPanX}
                    min={-40}
                    max={40}
                    step={1}
                    displayValue={`${media.bannerPanX}%`}
                    onChange={(bannerPanX) => onMediaChange({ bannerPanX })}
                  />
                  <SliderRow
                    label="Y"
                    value={media.bannerPanY}
                    min={-40}
                    max={40}
                    step={1}
                    displayValue={`${media.bannerPanY}%`}
                    onChange={(bannerPanY) => onMediaChange({ bannerPanY })}
                  />
                </div>
              </div>
            </section>

            <div className="h-px bg-[#1C1C20]" />

            {/* Feed image */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-medium text-[#FAFAFA]">Feed image</span>
                {media.postImageUrl && (
                  <button
                    type="button"
                    onClick={onRemovePostImage}
                    title="Remove feed image"
                    className="inline-flex items-center gap-1 text-[11px] text-[#71717A] transition-colors duration-150 hover:text-rose-400"
                  >
                    <Trash2 className="h-3 w-3" strokeWidth={1.5} />
                    <span>Remove</span>
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => postInputRef.current?.click()}
                className="flex h-8 w-full items-center justify-center gap-1.5 rounded-[8px] border border-dashed border-[#222227] bg-[#121215] text-[11px] font-medium text-[#A1A1AA] transition-colors duration-150 hover:border-[#3F3F46] hover:text-[#FAFAFA]"
              >
                <ImagePlus className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>{media.postImageUrl ? 'Replace' : 'Attach image'}</span>
              </button>
              <input
                ref={postInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e: ChangeEvent<HTMLInputElement>) => {
                  const f = e.target.files?.[0];
                  if (f) onUploadPostImage(f);
                  e.target.value = '';
                }}
              />
            </section>
          </div>
        )}

        {tab === 'profile' && (
          <div className="space-y-3">
            <label className="block space-y-1.5">
              <span className="block text-[11px] font-medium text-[#71717A]">Name</span>
              <input
                type="text"
                value={identity.displayName}
                onChange={(e) => onIdentityChange({ displayName: e.target.value })}
                className="xs-input"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="block text-[11px] font-medium text-[#71717A]">Handle</span>
              <div className="flex items-center rounded-[8px] border border-[#222227] bg-[#121215] px-2.5 transition-colors duration-150 hover:border-[#3F3F46] focus-within:border-[#52525B] focus-within:bg-[#151519]">
                <span className="text-[12px] text-[#52525B]">@</span>
                <input
                  type="text"
                  value={identity.handle}
                  onChange={(e) =>
                    onIdentityChange({ handle: e.target.value.replace(/^@/, '') })
                  }
                  className="w-full bg-transparent py-1.5 pl-1 text-[12px] text-[#FAFAFA] outline-none"
                />
              </div>
            </label>

            <div className="space-y-1.5">
              <span className="block text-[11px] font-medium text-[#71717A]">Badge</span>
              <SegmentedControl<VerifiedBadgeType>
                fullWidth
                size="xs"
                ariaLabel="Verification badge"
                value={identity.verified}
                onChange={(verified) => onIdentityChange({ verified })}
                options={[
                  { value: 'none', label: 'None' },
                  { value: 'blue', label: 'Blue' },
                  { value: 'gold', label: 'Gold', title: 'Gold badge uses squircle avatar' },
                  { value: 'grey', label: 'Grey' },
                ]}
              />
            </div>

            <label className="block space-y-1.5">
              <span className="block text-[11px] font-medium text-[#71717A]">Bio</span>
              <div className="relative">
                <textarea
                  rows={3}
                  value={identity.bio}
                  onFocus={() => setBioFocused(true)}
                  onBlur={() => setBioFocused(false)}
                  onChange={(e) => onIdentityChange({ bio: e.target.value })}
                  className="xs-input resize-none pb-5 leading-relaxed"
                />
                {bioFocused && (
                  <span
                    className={`pointer-events-none absolute right-2.5 bottom-1.5 font-mono text-[10px] tabular-nums ${
                      identity.bio.length > 160 ? 'text-amber-400' : 'text-[#52525B]'
                    }`}
                  >
                    {identity.bio.length}/160
                  </span>
                )}
              </div>
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1.5">
                <span className="block text-[11px] font-medium text-[#71717A]">Location</span>
                <input
                  type="text"
                  value={identity.location}
                  onChange={(e) => onIdentityChange({ location: e.target.value })}
                  className="xs-input"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="block text-[11px] font-medium text-[#71717A]">Website</span>
                <input
                  type="text"
                  value={identity.website}
                  onChange={(e) => onIdentityChange({ website: e.target.value })}
                  className="xs-input"
                />
              </label>
            </div>

            <label className="block space-y-1.5">
              <span className="block text-[11px] font-medium text-[#71717A]">Joined</span>
              <input
                type="text"
                value={identity.joinDate}
                onChange={(e) => onIdentityChange({ joinDate: e.target.value })}
                className="xs-input"
              />
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1.5">
                <span className="block text-[11px] font-medium text-[#71717A]">Following</span>
                <input
                  type="text"
                  value={identity.following}
                  onChange={(e) => onIdentityChange({ following: e.target.value })}
                  className="xs-input font-mono tabular-nums"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="block text-[11px] font-medium text-[#71717A]">Followers</span>
                <input
                  type="text"
                  value={identity.followers}
                  onChange={(e) => onIdentityChange({ followers: e.target.value })}
                  className="xs-input font-mono tabular-nums"
                />
              </label>
            </div>

            <div className="flex justify-end border-t border-[#1C1C20] pt-3">
              <button
                type="button"
                onClick={onResetIdentity}
                className="inline-flex items-center gap-1 text-[11px] text-[#71717A] transition-colors duration-150 hover:text-[#FAFAFA]"
              >
                <RotateCcw className="h-3 w-3" strokeWidth={1.5} />
                <span>Reset</span>
              </button>
            </div>
          </div>
        )}

        {tab === 'copy' && (
          <div className="space-y-3">
            <label className="block space-y-1.5">
              <span className="block text-[11px] font-medium text-[#71717A]">Post</span>
              <textarea
                rows={4}
                value={content.tweetText}
                onChange={(e) => onContentChange({ tweetText: e.target.value })}
                className="xs-input resize-none leading-relaxed"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="block text-[11px] font-medium text-[#71717A]">Time</span>
              <input
                type="text"
                value={content.tweetTime}
                onChange={(e) => onContentChange({ tweetTime: e.target.value })}
                className="xs-input font-mono"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="block text-[11px] font-medium text-[#71717A]">Reply</span>
              <textarea
                rows={2}
                value={content.replyText}
                onChange={(e) => onContentChange({ replyText: e.target.value })}
                className="xs-input resize-none leading-relaxed"
              />
            </label>

            <div className="h-px bg-[#1C1C20]" />

            <label className="block space-y-1.5">
              <span className="block text-[11px] font-medium text-[#71717A]">Message</span>
              <textarea
                rows={2}
                value={content.dmMessage}
                onChange={(e) => onContentChange({ dmMessage: e.target.value })}
                className="xs-input resize-none leading-relaxed"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="block text-[11px] font-medium text-[#71717A]">DM reply</span>
              <input
                type="text"
                value={content.dmReply}
                onChange={(e) => onContentChange({ dmReply: e.target.value })}
                className="xs-input"
              />
            </label>

            <div className="flex justify-end border-t border-[#1C1C20] pt-3">
              <button
                type="button"
                onClick={onResetContent}
                className="inline-flex items-center gap-1 text-[11px] text-[#71717A] transition-colors duration-150 hover:text-[#FAFAFA]"
              >
                <RotateCcw className="h-3 w-3" strokeWidth={1.5} />
                <span>Reset</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
