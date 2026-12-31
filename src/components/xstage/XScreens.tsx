import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  BarChart2,
  BatteryFull,
  Bookmark,
  Calendar,
  Camera,
  Heart,
  Link as LinkIcon,
  Mail,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Pin,
  Repeat2,
  Search,
  Send,
  Share,
  Signal,
  Wifi,
} from 'lucide-react';
import type {
  MediaAssetState,
  ProfileIdentity,
  SampleContent,
  ScreenId,
  VerifiedBadgeType,
  XTheme,
} from '../../types';
import { X_PALETTES } from '../../types';
import { OTHER_PEOPLE_AVATARS } from '../../utils/sampleAssets';

export interface XScreenProps {
  media: MediaAssetState;
  identity: ProfileIdentity;
  content: SampleContent;
  theme: XTheme;
  showSafeZones: boolean;
  onIdentityChange?: (patch: Partial<ProfileIdentity>) => void;
  onContentChange?: (patch: Partial<SampleContent>) => void;
  onUploadPfp?: (file: File) => void;
  onUploadBanner?: (file: File) => void;
}

/**
 * Exact authentic X (Twitter) solid scalloped/burst verified checkmark seal
 * matching the attached reference image (solid #1D9BF0 rosette with crisp cutout checkmark).
 */
export function VerifiedIcon({
  type,
  size = 16,
  checkColor = '#000000',
  onClick,
}: {
  type: VerifiedBadgeType;
  size?: number;
  checkColor?: string;
  onClick?: () => void;
}) {
  if (type === 'none') {
    return null;
  }

  const fill = type === 'gold' ? '#E8B931' : type === 'grey' ? '#829AAB' : '#1D9BF0';
  const badgeSvg = (
    <svg
      viewBox="0 0 22 22"
      width={size}
      height={size}
      className="shrink-0"
      aria-label={`Verified ${type} badge`}
      role="img"
    >
      <path
        fill={fill}
        d="M20.396 11c-.018-.646-.215-1.275-.57-1.816-.354-.54-.852-.972-1.438-1.246.223-.607.27-1.264.14-1.897-.131-.634-.437-1.218-.882-1.687-.47-.445-1.053-.75-1.687-.882-.633-.13-1.29-.083-1.897.14-.273-.587-.704-1.086-1.245-1.44S11.647 1.62 11 1.604c-.646.017-1.273.213-1.813.568s-.969.854-1.24 1.44c-.608-.223-1.267-.272-1.902-.14-.635.13-1.22.436-1.69.882-.445.47-.749 1.055-.878 1.688-.13.633-.08 1.29.144 1.896-.587.274-1.087.705-1.443 1.245-.356.54-.555 1.17-.574 1.817.02.647.218 1.276.574 1.817.356.54.856.972 1.443 1.245-.224.606-.274 1.263-.144 1.896.13.634.433 1.218.877 1.688.47.443 1.054.747 1.687.878.633.132 1.29.084 1.897-.136.274.586.705 1.084 1.246 1.439.54.354 1.17.551 1.816.569.647-.016 1.276-.213 1.817-.567s.972-.854 1.245-1.44c.604.239 1.266.296 1.903.164.636-.132 1.22-.447 1.68-.907.46-.46.776-1.044.908-1.681s.075-1.299-.165-1.903c.586-.274 1.084-.705 1.439-1.246.354-.54.551-1.17.569-1.816z"
      />
      <path
        fill={checkColor}
        d="M9.662 14.85l-3.429-3.428 1.293-1.302 2.072 2.072 4.4-4.794 1.347 1.246z"
      />
    </svg>
  );

  if (!onClick) return badgeSvg;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      title="Click to cycle verified badge"
      className="inline-flex shrink-0 items-center rounded-full transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#1D9BF0]"
      aria-label="Cycle verified badge"
    >
      {badgeSvg}
    </button>
  );
}

function nextBadge(current: VerifiedBadgeType): VerifiedBadgeType {
  const order: VerifiedBadgeType[] = ['none', 'blue', 'gold', 'grey'];
  return order[(order.indexOf(current) + 1) % order.length];
}

/**
 * Renders @mentions, #hashtags, and domain URLs in authentic X Blue (#1D9BF0).
 */
export function RichXText({ text, xBlue = '#1D9BF0' }: { text: string; xBlue?: string }) {
  const tokenRegex =
    /(@[a-zA-Z0-9_]+|#[a-zA-Z0-9_]+|https?:\/\/[^\s]+|\b[a-zA-Z0-9-]+\.(?:io|com|dev|co|org|ai|app|design|net)\b(?:\/[^\s]*)?)/g;
  const parts = text.split(tokenRegex);

  return (
    <>
      {parts.map((part, idx) => {
        if (!part) return null;
        if (idx % 2 === 1) {
          return (
            <span key={idx} style={{ color: xBlue }}>
              {part}
            </span>
          );
        }
        return <span key={idx}>{part}</span>;
      })}
    </>
  );
}

/**
 * Inline click-to-edit single-line text field directly inside any X preview panel.
 */
export function InlineText({
  value,
  onSave,
  className = '',
  placeholder = 'Click to edit',
  prefix = '',
  stripPrefix = false,
  inputClassName = '',
}: {
  value: string;
  onSave?: (next: string) => void;
  className?: string;
  placeholder?: string;
  prefix?: string;
  stripPrefix?: boolean;
  inputClassName?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  if (!onSave) {
    return (
      <span className={className}>
        {prefix}
        {value || placeholder}
      </span>
    );
  }

  if (editing) {
    return (
      <input
        ref={inputRef}
        type="text"
        value={draft}
        onChange={(e) => {
          const val = stripPrefix ? e.target.value.replace(/^@/, '') : e.target.value;
          setDraft(val);
          onSave(val);
        }}
        onBlur={() => setEditing(false)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === 'Escape') {
            setEditing(false);
          }
        }}
        onClick={(e) => e.stopPropagation()}
        className={`min-w-[40px] max-w-full rounded bg-[#1D9BF0]/15 px-1 outline-none ring-1 ring-[#1D9BF0] ${inputClassName || className}`}
      />
    );
  }

  return (
    <span
      role="button"
      tabIndex={0}
      title="Double-click to edit inline"
      onDoubleClick={(e) => {
        e.stopPropagation();
        window.dispatchEvent(new CustomEvent('xstage:inline-edit'));
        setEditing(true);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          window.dispatchEvent(new CustomEvent('xstage:inline-edit'));
          setEditing(true);
        }
      }}
      className={`cursor-text rounded px-0.5 -mx-0.5 transition-colors hover:outline-1 hover:outline-dashed hover:outline-[#1D9BF0]/70 ${className}`}
    >
      {prefix}
      {value || placeholder}
    </span>
  );
}

/**
 * Inline click-to-edit multi-line rich X text area (shows @/#/URL blue highlights when idle).
 */
export function InlineRichArea({
  value,
  onSave,
  xBlue,
  className = '',
  rows = 3,
}: {
  value: string;
  onSave?: (next: string) => void;
  xBlue: string;
  className?: string;
  rows?: number;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const areaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  useEffect(() => {
    if (editing && areaRef.current) {
      areaRef.current.focus();
    }
  }, [editing]);

  if (!onSave) {
    return (
      <p className={className}>
        <RichXText text={value} xBlue={xBlue} />
      </p>
    );
  }

  if (editing) {
    return (
      <textarea
        ref={areaRef}
        rows={rows}
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          onSave(e.target.value);
        }}
        onBlur={() => setEditing(false)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setEditing(false);
        }}
        onClick={(e) => e.stopPropagation()}
        className={`w-full resize-y rounded bg-[#1D9BF0]/12 p-1 outline-none ring-1 ring-[#1D9BF0] ${className}`}
      />
    );
  }

  return (
    <p
      role="button"
      tabIndex={0}
      title="Double-click to edit inline"
      onDoubleClick={(e) => {
        e.stopPropagation();
        window.dispatchEvent(new CustomEvent('xstage:inline-edit'));
        setEditing(true);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          window.dispatchEvent(new CustomEvent('xstage:inline-edit'));
          setEditing(true);
        }
      }}
      className={`cursor-text rounded px-0.5 -mx-0.5 transition-colors hover:outline-1 hover:outline-dashed hover:outline-[#1D9BF0]/70 ${className}`}
    >
      <RichXText text={value || 'Click to edit text'} xBlue={xBlue} />
    </p>
  );
}

/**
 * Authentic X Avatar mask with optional direct click-to-upload overlay on any panel.
 */
export function XAvatar({
  media,
  identity,
  size,
  ringColor,
  ringWidth = 0,
  onUploadPfp,
}: {
  media: MediaAssetState;
  identity: ProfileIdentity;
  size: number;
  ringColor?: string;
  ringWidth?: number;
  onUploadPfp?: (file: File) => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const isBusiness = identity.verified === 'gold';
  const borderRadius = isBusiness ? Math.max(4, Math.round(size * 0.14)) : '9999px';

  return (
    <div
      className={`group/pfp relative shrink-0 overflow-hidden ${onUploadPfp ? 'cursor-pointer' : ''}`}
      style={{
        width: size,
        height: size,
        borderRadius,
        border: ringWidth > 0 ? `${ringWidth}px solid ${ringColor ?? 'transparent'}` : 'none',
        boxSizing: 'content-box',
        backgroundColor: '#CFD9DE',
      }}
      title={onUploadPfp ? 'Click to upload profile picture' : undefined}
      onClick={(e) => {
        if (!onUploadPfp) return;
        e.stopPropagation();
        inputRef.current?.click();
      }}
    >
      {media.pfpUrl ? (
        <img
          src={media.pfpUrl}
          alt={identity.displayName || 'Profile avatar'}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
          style={{
            transform: `translate(${media.pfpPanX}%, ${media.pfpPanY}%) scale(${media.pfpZoom})`,
            transformOrigin: 'center center',
          }}
        />
      ) : (
        <div
          className="flex h-full w-full items-center justify-center bg-[#27272A] font-semibold text-[#A1A1AA]"
          style={{ fontSize: Math.max(10, Math.round(size * 0.36)) }}
        >
          {(identity.displayName || 'X').trim().charAt(0).toUpperCase()}
        </div>
      )}
      {onUploadPfp && (
        <>
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/50 text-white opacity-0 transition-opacity duration-150 group-hover/pfp:opacity-100">
            <Camera
              style={{
                width: Math.max(12, Math.min(24, size * 0.34)),
                height: Math.max(12, Math.min(24, size * 0.34)),
              }}
            />
          </div>
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            className="hidden"
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onUploadPfp(f);
              e.target.value = '';
            }}
          />
        </>
      )}
    </div>
  );
}

function XBannerImage({
  media,
  onUploadBanner,
}: {
  media: MediaAssetState;
  onUploadBanner?: (file: File) => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div
      className={`group/bnr relative h-full w-full ${onUploadBanner ? 'cursor-pointer' : ''}`}
      onClick={(e) => {
        if (!onUploadBanner) return;
        e.stopPropagation();
        inputRef.current?.click();
      }}
      title={onUploadBanner ? 'Click to upload banner image' : undefined}
    >
      <img
        src={media.bannerUrl}
        alt="Profile header banner"
        referrerPolicy="no-referrer"
        className="h-full w-full object-cover"
        style={{
          transform: `translate(${media.bannerPanX}%, ${media.bannerPanY}%) scale(${media.bannerZoom})`,
          transformOrigin: 'center center',
        }}
      />
      {onUploadBanner && (
        <>
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition-opacity duration-150 group-hover/bnr:opacity-100">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-black/75 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur-xs">
              <Camera className="h-3.5 w-3.5" />
              <span>Change banner</span>
            </span>
          </div>
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onUploadBanner(f);
              e.target.value = '';
            }}
          />
        </>
      )}
    </div>
  );
}

function EngagementBar({ muted, accentBlue }: { muted: string; accentBlue: string }) {
  const [liked, setLiked] = useState(false);
  const [reposted, setReposted] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);

  return (
    <div
      className="mt-2.5 flex items-center justify-between text-[12px] tabular-nums"
      style={{ color: muted }}
    >
      <span className="inline-flex items-center gap-1.5">
        <MessageCircle className="h-[15px] w-[15px]" />
        <span>48</span>
      </span>
      <button
        type="button"
        onClick={() => setReposted((r) => !r)}
        className="inline-flex items-center gap-1.5 transition-colors"
        style={{ color: reposted ? '#00BA7C' : muted }}
      >
        <Repeat2 className="h-[15px] w-[15px]" />
        <span>{reposted ? 143 : 142}</span>
      </button>
      <button
        type="button"
        onClick={() => setLiked((l) => !l)}
        className="inline-flex items-center gap-1.5 transition-colors"
        style={{ color: liked ? '#F91880' : muted }}
      >
        <Heart className="h-[15px] w-[15px]" fill={liked ? '#F91880' : 'none'} />
        <span>{liked ? 1285 : 1284}</span>
      </button>
      <span className="inline-flex items-center gap-1.5">
        <BarChart2 className="h-[15px] w-[15px]" />
        <span>42K</span>
      </span>
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => setBookmarked((b) => !b)}
          aria-label="Bookmark post"
          style={{ color: bookmarked ? accentBlue : muted }}
        >
          <Bookmark className="h-[15px] w-[15px]" fill={bookmarked ? accentBlue : 'none'} />
        </button>
        <Share className="h-[15px] w-[15px]" />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 1. DESKTOP PROFILE PAGE                                                    */
/* -------------------------------------------------------------------------- */
export function DesktopProfileScreen({
  media,
  identity,
  content,
  theme,
  showSafeZones,
  onIdentityChange,
  onContentChange,
  onUploadPfp,
  onUploadBanner,
}: XScreenProps) {
  const p = X_PALETTES[theme];
  const [following, setFollowing] = useState(false);
  const isBusiness = identity.verified === 'gold';

  return (
    <div
      className="x-mockup-surface x-font mx-auto w-full max-w-[600px] overflow-hidden"
      style={{ backgroundColor: p.bg, color: p.text }}
    >
      {/* Top sticky header */}
      <div
        className="flex items-center gap-5 px-4 py-2"
        style={{ borderBottom: `1px solid ${p.border}` }}
      >
        <ArrowLeft className="h-4 w-4 shrink-0" />
        <div className="min-w-0">
          <div className="flex items-center gap-1">
            <InlineText
              value={identity.displayName}
              onSave={onIdentityChange ? (displayName) => onIdentityChange({ displayName }) : undefined}
              className="truncate text-[17px] font-bold leading-tight"
            />
            <VerifiedIcon
              type={identity.verified}
              size={16}
              checkColor={p.bg}
              onClick={
                onIdentityChange
                  ? () => onIdentityChange({ verified: nextBadge(identity.verified) })
                  : undefined
              }
            />
          </div>
          <div className="text-[12px] tabular-nums" style={{ color: p.muted }}>
            1,482 posts
          </div>
        </div>
      </div>

      {/* Full 3:1 Header Banner */}
      <div className="relative aspect-[3/1] w-full overflow-hidden">
        <XBannerImage media={media} onUploadBanner={onUploadBanner} />

        {showSafeZones && (
          <div className="pointer-events-none absolute inset-0">
            <div
              className="absolute inset-y-0 left-[11%] right-[11%] border-x border-dashed border-amber-400/90"
              style={{ backgroundColor: 'rgba(245, 158, 11, 0.08)' }}
            >
              <span className="absolute right-2 top-2 rounded bg-black/80 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                Mobile Center Safe Zone
              </span>
            </div>
            <div className="absolute inset-x-0 top-0 h-[12%] border-b border-dashed border-white/40 bg-black/25" />
            <div className="absolute inset-x-0 bottom-0 h-[12%] border-t border-dashed border-white/40 bg-black/25" />
            <div
              className="absolute border-2 border-dashed border-emerald-400 bg-emerald-400/20"
              style={{
                width: 142,
                height: 142,
                left: 12,
                bottom: -71,
                borderRadius: isBusiness ? 20 : '9999px',
              }}
            />
            <span className="absolute bottom-2 left-[162px] rounded bg-black/80 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
              PFP cutout 134px
            </span>
          </div>
        )}
      </div>

      {/* Overlapping 134px PFP + Action Row */}
      <div className="px-4 pb-3">
        <div className="relative flex items-end justify-between" style={{ marginTop: -71 }}>
          <XAvatar
            media={media}
            identity={identity}
            size={134}
            ringColor={p.bg}
            ringWidth={4}
            onUploadPfp={onUploadPfp}
          />
          <div className="flex items-center gap-2 pb-1">
            <button
              type="button"
              className="flex h-9 w-9 items-center justify-center rounded-full"
              style={{ border: `1px solid ${p.outlineBorder}`, color: p.text }}
              aria-label="More options"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
            <button
              type="button"
              className="flex h-9 w-9 items-center justify-center rounded-full"
              style={{ border: `1px solid ${p.outlineBorder}`, color: p.text }}
              aria-label="Message"
            >
              <Mail className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setFollowing((f) => !f)}
              className="rounded-full px-4 py-1.5 text-[14px] font-bold transition-opacity hover:opacity-90"
              style={
                following
                  ? { backgroundColor: 'transparent', color: p.text, border: `1px solid ${p.outlineBorder}` }
                  : { backgroundColor: p.buttonBg, color: p.buttonText }
              }
            >
              {following ? 'Following' : 'Follow'}
            </button>
          </div>
        </div>

        {/* Name, handle, rich bio */}
        <div className="mt-3">
          <div className="flex items-center gap-1.5">
            <InlineText
              value={identity.displayName}
              onSave={onIdentityChange ? (displayName) => onIdentityChange({ displayName }) : undefined}
              className="text-[20px] font-extrabold leading-tight"
            />
            <VerifiedIcon
              type={identity.verified}
              size={19}
              checkColor={p.bg}
              onClick={
                onIdentityChange
                  ? () => onIdentityChange({ verified: nextBadge(identity.verified) })
                  : undefined
              }
            />
          </div>
          <div className="text-[14px]" style={{ color: p.muted }}>
            <InlineText
              value={identity.handle}
              prefix="@"
              stripPrefix
              onSave={onIdentityChange ? (handle) => onIdentityChange({ handle }) : undefined}
            />
          </div>
        </div>

        <InlineRichArea
          value={identity.bio}
          onSave={onIdentityChange ? (bio) => onIdentityChange({ bio }) : undefined}
          xBlue={p.xBlue}
          className="mt-2.5 whitespace-pre-wrap text-[15px] leading-[1.4]"
          rows={3}
        />

        <div
          className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px]"
          style={{ color: p.muted }}
        >
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-4 w-4" />
            <InlineText
              value={identity.location}
              placeholder="Location"
              onSave={onIdentityChange ? (location) => onIdentityChange({ location }) : undefined}
            />
          </span>
          <span className="inline-flex items-center gap-1" style={{ color: p.xBlue }}>
            <LinkIcon className="h-4 w-4" style={{ color: p.muted }} />
            <InlineText
              value={identity.website}
              placeholder="website.com"
              onSave={onIdentityChange ? (website) => onIdentityChange({ website }) : undefined}
            />
          </span>
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-4 w-4" />
            <InlineText
              value={identity.joinDate}
              placeholder="Joined date"
              onSave={onIdentityChange ? (joinDate) => onIdentityChange({ joinDate }) : undefined}
            />
          </span>
        </div>

        <div className="mt-2.5 flex items-center gap-5 text-[14px] tabular-nums">
          <span>
            <InlineText
              value={identity.following}
              onSave={onIdentityChange ? (following) => onIdentityChange({ following }) : undefined}
              className="font-bold"
            />{' '}
            <span style={{ color: p.muted }}>Following</span>
          </span>
          <span>
            <InlineText
              value={identity.followers}
              onSave={onIdentityChange ? (followers) => onIdentityChange({ followers }) : undefined}
              className="font-bold"
            />{' '}
            <span style={{ color: p.muted }}>Followers</span>
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div
        className="grid grid-cols-5 text-center text-[14px] font-semibold"
        style={{ borderBottom: `1px solid ${p.border}` }}
      >
        {['Posts', 'Replies', 'Highlights', 'Media', 'Likes'].map((tab, i) => (
          <div key={tab} className="relative py-3" style={{ color: i === 0 ? p.text : p.muted }}>
            {tab}
            {i === 0 && (
              <span
                className="absolute bottom-0 left-1/2 h-[3.5px] w-14 -translate-x-1/2 rounded-full"
                style={{ backgroundColor: p.xBlue }}
              />
            )}
          </div>
        ))}
      </div>

      {/* Pinned Tweet Preview */}
      <div className="px-4 py-3">
        <div
          className="mb-1.5 flex items-center gap-1.5 pl-8 text-[12px] font-bold"
          style={{ color: p.muted }}
        >
          <Pin className="h-3.5 w-3.5" />
          <span>Pinned</span>
        </div>
        <div className="flex gap-3">
          <XAvatar media={media} identity={identity} size={40} onUploadPfp={onUploadPfp} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-1 gap-y-0.5 text-[14px]">
              <InlineText
                value={identity.displayName}
                onSave={onIdentityChange ? (displayName) => onIdentityChange({ displayName }) : undefined}
                className="font-bold whitespace-nowrap"
              />
              <VerifiedIcon
                type={identity.verified}
                size={15}
                checkColor={p.bg}
                onClick={
                  onIdentityChange
                    ? () => onIdentityChange({ verified: nextBadge(identity.verified) })
                    : undefined
                }
              />
              <span className="whitespace-nowrap" style={{ color: p.muted }}>
                @{identity.handle}
              </span>
              <span className="whitespace-nowrap" style={{ color: p.muted }}>
                · {content.tweetTime}
              </span>
            </div>
            <InlineRichArea
              value={content.tweetText}
              onSave={onContentChange ? (tweetText) => onContentChange({ tweetText }) : undefined}
              xBlue={p.xBlue}
              className="mt-1 whitespace-pre-wrap text-[14px] leading-[1.4]"
              rows={3}
            />
            <EngagementBar muted={p.muted} accentBlue={p.xBlue} />
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. MOBILE PROFILE PAGE (Realistic iOS Phone Frame)                         */
/* -------------------------------------------------------------------------- */
export function MobileProfileScreen({
  media,
  identity,
  content,
  theme,
  showSafeZones,
  onIdentityChange,
  onContentChange,
  onUploadPfp,
  onUploadBanner,
}: XScreenProps) {
  const p = X_PALETTES[theme];
  const isBusiness = identity.verified === 'gold';

  return (
    <div className="mx-auto w-full max-w-[390px] overflow-hidden rounded-[34px] border-[6px] border-[#1F1F23] bg-black shadow-2xl">
      <div className="x-mockup-surface x-font w-full" style={{ backgroundColor: p.bg, color: p.text }}>
        {/* Header Banner (~130px) */}
        <div className="relative h-[130px] w-full overflow-hidden">
          <XBannerImage media={media} onUploadBanner={onUploadBanner} />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-black/55 to-transparent" />

          {/* iOS Status Bar */}
          <div className="pointer-events-none relative z-10 flex items-center justify-between px-5 pt-2.5 text-[12px] font-semibold text-white">
            <span>9:41</span>
            <div className="h-[18px] w-[76px] rounded-full bg-black/90" />
            <div className="flex items-center gap-1.5">
              <Signal className="h-3.5 w-3.5" />
              <Wifi className="h-3.5 w-3.5" />
              <BatteryFull className="h-4 w-4" />
            </div>
          </div>

          {/* Translucent Circular Nav Buttons */}
          <div className="pointer-events-none relative z-10 mt-2 flex items-center justify-between px-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm">
              <ArrowLeft className="h-4 w-4" />
            </span>
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm">
                <Search className="h-4 w-4" />
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm">
                <MoreHorizontal className="h-4 w-4" />
              </span>
            </div>
          </div>

          {showSafeZones && (
            <div className="pointer-events-none absolute inset-0 z-20">
              <div className="absolute left-2.5 top-[34px] h-9 w-9 rounded-full border-2 border-dashed border-rose-400 bg-rose-500/25" />
              <div className="absolute right-2.5 top-[34px] h-9 w-[74px] rounded-full border-2 border-dashed border-rose-400 bg-rose-500/25" />
              <div
                className="absolute border-2 border-dashed border-emerald-400 bg-emerald-400/25"
                style={{
                  width: 86,
                  height: 86,
                  left: 12,
                  bottom: -43,
                  borderRadius: isBusiness ? 14 : '9999px',
                }}
              />
              <span className="absolute bottom-1.5 right-2 rounded bg-black/80 px-1.5 py-0.5 font-mono text-[9px] text-rose-300">
                UI Obstruction Zones
              </span>
            </div>
          )}
        </div>

        {/* Overlapping 80px PFP + Follow Pill */}
        <div className="px-4 pb-3">
          <div className="relative flex items-end justify-between" style={{ marginTop: -43 }}>
            <XAvatar
              media={media}
              identity={identity}
              size={80}
              ringColor={p.bg}
              ringWidth={3.5}
              onUploadPfp={onUploadPfp}
            />
            <span
              className="mb-1 rounded-full px-4 py-1.5 text-[13px] font-bold"
              style={{ backgroundColor: p.buttonBg, color: p.buttonText }}
            >
              Follow
            </span>
          </div>

          <div className="mt-2">
            <div className="flex items-center gap-1">
              <InlineText
                value={identity.displayName}
                onSave={onIdentityChange ? (displayName) => onIdentityChange({ displayName }) : undefined}
                className="truncate text-[18px] font-extrabold leading-tight"
              />
              <VerifiedIcon
                type={identity.verified}
                size={17}
                checkColor={p.bg}
                onClick={
                  onIdentityChange
                    ? () => onIdentityChange({ verified: nextBadge(identity.verified) })
                    : undefined
                }
              />
            </div>
            <div className="text-[13px]" style={{ color: p.muted }}>
              <InlineText
                value={identity.handle}
                prefix="@"
                stripPrefix
                onSave={onIdentityChange ? (handle) => onIdentityChange({ handle }) : undefined}
              />
            </div>
          </div>

          <InlineRichArea
            value={identity.bio}
            onSave={onIdentityChange ? (bio) => onIdentityChange({ bio }) : undefined}
            xBlue={p.xBlue}
            className="mt-2 text-[13.5px] leading-[1.35]"
            rows={3}
          />

          <div
            className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px]"
            style={{ color: p.muted }}
          >
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3 w-3" />
              <InlineText
                value={identity.location}
                onSave={onIdentityChange ? (location) => onIdentityChange({ location }) : undefined}
              />
            </span>
            <span className="inline-flex items-center gap-1" style={{ color: p.xBlue }}>
              <LinkIcon className="h-3 w-3" style={{ color: p.muted }} />
              <InlineText
                value={identity.website}
                onSave={onIdentityChange ? (website) => onIdentityChange({ website }) : undefined}
              />
            </span>
          </div>

          <div className="mt-2 flex items-center gap-4 text-[13px] tabular-nums">
            <span>
              <strong className="font-bold">{identity.following}</strong>{' '}
              <span style={{ color: p.muted }}>Following</span>
            </span>
            <span>
              <strong className="font-bold">{identity.followers}</strong>{' '}
              <span style={{ color: p.muted }}>Followers</span>
            </span>
          </div>
        </div>

        <div
          className="grid grid-cols-4 text-center text-[13px] font-semibold"
          style={{ borderBottom: `1px solid ${p.border}` }}
        >
          {['Posts', 'Replies', 'Media', 'Likes'].map((tab, i) => (
            <div key={tab} className="relative py-2.5" style={{ color: i === 0 ? p.text : p.muted }}>
              {tab}
              {i === 0 && (
                <span
                  className="absolute bottom-0 left-1/2 h-[3px] w-11 -translate-x-1/2 rounded-full"
                  style={{ backgroundColor: p.xBlue }}
                />
              )}
            </div>
          ))}
        </div>

        {/* Start of first post */}
        <div className="flex gap-2.5 px-4 py-3">
          <XAvatar media={media} identity={identity} size={36} onUploadPfp={onUploadPfp} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-1 gap-y-0.5 text-[13px] leading-tight">
              <span className="whitespace-nowrap font-bold">{identity.displayName}</span>
              <VerifiedIcon type={identity.verified} size={14} checkColor={p.bg} />
              <span className="whitespace-nowrap" style={{ color: p.muted }}>
                @{identity.handle}
              </span>
              <span className="whitespace-nowrap" style={{ color: p.muted }}>
                · {content.tweetTime}
              </span>
            </div>
            <InlineRichArea
              value={content.tweetText}
              onSave={onContentChange ? (tweetText) => onContentChange({ tweetText }) : undefined}
              xBlue={p.xBlue}
              className="mt-1 line-clamp-3 text-[13px] leading-snug"
              rows={2}
            />
          </div>
        </div>

        <div className="flex justify-center pb-2 pt-1">
          <div className="h-1 w-28 rounded-full" style={{ backgroundColor: p.muted, opacity: 0.4 }} />
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. HOME FEED / TIMELINE POST                                               */
/* -------------------------------------------------------------------------- */
export function HomeFeedScreen({
  media,
  identity,
  content,
  theme,
  onIdentityChange,
  onContentChange,
  onUploadPfp,
}: XScreenProps) {
  const p = X_PALETTES[theme];

  return (
    <article
      className="x-mockup-surface x-font w-full px-4 py-3.5"
      style={{ backgroundColor: p.bg, color: p.text }}
    >
      <div className="flex gap-3">
        <XAvatar media={media} identity={identity} size={40} onUploadPfp={onUploadPfp} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-x-1 gap-y-0.5 text-[15px] leading-tight">
              <InlineText
                value={identity.displayName}
                onSave={onIdentityChange ? (displayName) => onIdentityChange({ displayName }) : undefined}
                className="whitespace-nowrap font-bold"
              />
              <VerifiedIcon
                type={identity.verified}
                size={15}
                checkColor={p.bg}
                onClick={
                  onIdentityChange
                    ? () => onIdentityChange({ verified: nextBadge(identity.verified) })
                    : undefined
                }
              />
              <span className="whitespace-nowrap" style={{ color: p.muted }}>
                <InlineText
                  value={identity.handle}
                  prefix="@"
                  stripPrefix
                  onSave={onIdentityChange ? (handle) => onIdentityChange({ handle }) : undefined}
                />
              </span>
              <span className="whitespace-nowrap" style={{ color: p.muted }}>
                · {content.tweetTime}
              </span>
            </div>
            <MoreHorizontal className="h-4 w-4 shrink-0" style={{ color: p.muted }} />
          </div>

          <InlineRichArea
            value={content.tweetText}
            onSave={onContentChange ? (tweetText) => onContentChange({ tweetText }) : undefined}
            xBlue={p.xBlue}
            className="mt-1.5 whitespace-pre-wrap text-[15px] leading-[1.42]"
            rows={4}
          />

          {media.postImageUrl && (
            <div
              className="mt-3 overflow-hidden rounded-[16px] border"
              style={{ borderColor: p.border }}
            >
              <img
                src={media.postImageUrl}
                alt="Post media attachment"
                referrerPolicy="no-referrer"
                className="max-h-64 w-full object-cover"
              />
            </div>
          )}

          <EngagementBar muted={p.muted} accentBlue={p.xBlue} />
        </div>
      </div>
    </article>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. REPLY THREAD / CONVERSATION CONTEXT                                     */
/* -------------------------------------------------------------------------- */
export function ReplyThreadScreen({
  media,
  identity,
  content,
  theme,
  onIdentityChange,
  onContentChange,
  onUploadPfp,
}: XScreenProps) {
  const p = X_PALETTES[theme];

  return (
    <div
      className="x-mockup-surface x-font w-full px-4 py-3.5"
      style={{ backgroundColor: p.bg, color: p.text }}
    >
      <div className="flex gap-3">
        <div className="flex flex-col items-center">
          <img
            src={OTHER_PEOPLE_AVATARS.sam}
            alt="Sam Rivera"
            className="h-10 w-10 shrink-0 rounded-full object-cover"
          />
          <div
            className="my-1 w-[2px] flex-1 min-h-[34px]"
            style={{ backgroundColor: p.border }}
          />
        </div>
        <div className="min-w-0 flex-1 pb-4">
          <div className="flex items-center gap-1 text-[14px]">
            <span className="font-bold">Sam Rivera</span>
            <VerifiedIcon type="blue" size={14} checkColor={p.bg} />
            <span style={{ color: p.muted }}>@founder_sam · 4h</span>
          </div>
          <p className="mt-1 text-[14px] leading-[1.4]">
            What&apos;s the quickest way to catch crop and contrast bugs before updating a profile for launch day?
          </p>
        </div>
      </div>

      <div className="flex gap-3">
        <XAvatar media={media} identity={identity} size={40} onUploadPfp={onUploadPfp} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-1 gap-y-0.5 text-[14px]">
            <InlineText
              value={identity.displayName}
              onSave={onIdentityChange ? (displayName) => onIdentityChange({ displayName }) : undefined}
              className="whitespace-nowrap font-bold"
            />
            <VerifiedIcon
              type={identity.verified}
              size={15}
              checkColor={p.bg}
              onClick={
                onIdentityChange
                  ? () => onIdentityChange({ verified: nextBadge(identity.verified) })
                  : undefined
              }
            />
            <span className="whitespace-nowrap" style={{ color: p.muted }}>
              @{identity.handle}
            </span>
            <span className="whitespace-nowrap" style={{ color: p.muted }}>
              · 3h
            </span>
          </div>
          <div className="mt-0.5 text-[13px]" style={{ color: p.muted }}>
            Replying to <span style={{ color: p.xBlue }}>@founder_sam</span>
          </div>
          <InlineRichArea
            value={content.replyText}
            onSave={onContentChange ? (replyText) => onContentChange({ replyText }) : undefined}
            xBlue={p.xBlue}
            className="mt-1.5 text-[14px] leading-[1.4]"
            rows={2}
          />
          <EngagementBar muted={p.muted} accentBlue={p.xBlue} />
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. DIRECT MESSAGES — INBOX & ACTIVE CHAT                                   */
/* -------------------------------------------------------------------------- */
export function DirectMessagesScreen({
  media,
  identity,
  content,
  theme,
  onIdentityChange,
  onContentChange,
  onUploadPfp,
}: XScreenProps) {
  const p = X_PALETTES[theme];

  return (
    <div
      className="x-mockup-surface x-font w-full divide-y"
      style={{ backgroundColor: p.bg, color: p.text, borderColor: p.border }}
    >
      <div className="px-4 py-3" style={{ borderColor: p.border }}>
        <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide" style={{ color: p.muted }}>
          Inbox Row
        </div>
        <div className="flex items-center gap-3">
          <XAvatar media={media} identity={identity} size={40} onUploadPfp={onUploadPfp} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1 text-[14px]">
                <InlineText
                  value={identity.displayName}
                  onSave={onIdentityChange ? (displayName) => onIdentityChange({ displayName }) : undefined}
                  className="truncate font-bold"
                />
                <VerifiedIcon
                  type={identity.verified}
                  size={14}
                  checkColor={p.bg}
                  onClick={
                    onIdentityChange
                      ? () => onIdentityChange({ verified: nextBadge(identity.verified) })
                      : undefined
                  }
                />
                <span className="truncate" style={{ color: p.muted }}>
                  @{identity.handle}
                </span>
              </div>
              <span className="shrink-0 text-[12px]" style={{ color: p.muted }}>
                12m
              </span>
            </div>
            <div className="mt-0.5 flex items-center justify-between gap-2">
              <p className="truncate text-[13px]" style={{ color: p.muted }}>
                {content.dmMessage}
              </p>
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: p.xBlue }}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="px-4 py-3.5" style={{ borderColor: p.border }}>
        <div className="mb-2.5 text-[11px] font-semibold uppercase tracking-wide" style={{ color: p.muted }}>
          Active Chat
        </div>
        <div className="space-y-3">
          <div className="flex items-end gap-2">
            <XAvatar media={media} identity={identity} size={32} onUploadPfp={onUploadPfp} />
            <div>
              <div
                className="max-w-[260px] rounded-2xl rounded-bl-sm px-3.5 py-2 text-[13px] leading-snug"
                style={{ backgroundColor: p.bubbleIn, color: p.text }}
              >
                <InlineText
                  value={content.dmMessage}
                  onSave={onContentChange ? (dmMessage) => onContentChange({ dmMessage }) : undefined}
                />
              </div>
              <div className="mt-1 text-[11px]" style={{ color: p.muted }}>
                9:28 AM
              </div>
            </div>
          </div>

          <div className="flex flex-col items-end">
            <div
              className="max-w-[260px] rounded-2xl rounded-br-sm px-3.5 py-2 text-[13px] leading-snug text-white"
              style={{ backgroundColor: p.bubbleOut }}
            >
              <InlineText
                value={content.dmReply}
                onSave={onContentChange ? (dmReply) => onContentChange({ dmReply }) : undefined}
              />
            </div>
            <div className="mt-1 text-[11px]" style={{ color: p.muted }}>
              9:31 AM · Seen
            </div>
          </div>
        </div>

        <div
          className="mt-3 flex items-center justify-between rounded-full px-3.5 py-2 text-[12px]"
          style={{ backgroundColor: p.bgSecondary, color: p.muted }}
        >
          <span>Start a new message</span>
          <Send className="h-3.5 w-3.5" style={{ color: p.xBlue }} />
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 6. DESKTOP PROFILE HOVER CARD                                              */
/* -------------------------------------------------------------------------- */
export function HoverCardScreen({
  media,
  identity,
  theme,
  onIdentityChange,
  onUploadPfp,
}: XScreenProps) {
  const p = X_PALETTES[theme];
  const [following, setFollowing] = useState(false);

  return (
    <div
      className="x-mockup-surface x-font flex items-center justify-center p-6"
      style={{ backgroundColor: p.bgSecondary }}
    >
      <div
        className="w-full max-w-[300px] rounded-2xl p-4"
        style={{ backgroundColor: p.bg, color: p.text, boxShadow: p.shadow }}
      >
        <div className="flex items-start justify-between">
          <XAvatar media={media} identity={identity} size={64} onUploadPfp={onUploadPfp} />
          <button
            type="button"
            onClick={() => setFollowing((f) => !f)}
            className="rounded-full px-4 py-1.5 text-[13px] font-bold transition-opacity hover:opacity-90"
            style={
              following
                ? { backgroundColor: 'transparent', color: p.text, border: `1px solid ${p.outlineBorder}` }
                : { backgroundColor: p.buttonBg, color: p.buttonText }
            }
          >
            {following ? 'Following' : 'Follow'}
          </button>
        </div>

        <div className="mt-2.5">
          <div className="flex items-center gap-1">
            <InlineText
              value={identity.displayName}
              onSave={onIdentityChange ? (displayName) => onIdentityChange({ displayName }) : undefined}
              className="truncate text-[16px] font-extrabold leading-tight"
            />
            <VerifiedIcon
              type={identity.verified}
              size={16}
              checkColor={p.bg}
              onClick={
                onIdentityChange
                  ? () => onIdentityChange({ verified: nextBadge(identity.verified) })
                  : undefined
              }
            />
          </div>
          <div className="text-[13px]" style={{ color: p.muted }}>
            <InlineText
              value={identity.handle}
              prefix="@"
              stripPrefix
              onSave={onIdentityChange ? (handle) => onIdentityChange({ handle }) : undefined}
            />
          </div>
        </div>

        <InlineRichArea
          value={identity.bio}
          onSave={onIdentityChange ? (bio) => onIdentityChange({ bio }) : undefined}
          xBlue={p.xBlue}
          className="mt-2.5 line-clamp-3 text-[13.5px] leading-[1.38]"
          rows={3}
        />

        <div className="mt-2.5 flex items-center gap-4 text-[13px] tabular-nums">
          <span>
            <strong className="font-bold">{identity.following}</strong>{' '}
            <span style={{ color: p.muted }}>Following</span>
          </span>
          <span>
            <strong className="font-bold">{identity.followers}</strong>{' '}
            <span style={{ color: p.muted }}>Followers</span>
          </span>
        </div>

        <div className="mt-3 flex items-center gap-2 text-[12px]" style={{ color: p.muted }}>
          <div className="flex -space-x-2">
            {[
              { src: OTHER_PEOPLE_AVATARS.kai, alt: 'Kai' },
              { src: OTHER_PEOPLE_AVATARS.maya, alt: 'Maya' },
              { src: OTHER_PEOPLE_AVATARS.sam, alt: 'Sam' },
            ].map((person) => (
              <img
                key={person.alt}
                src={person.src}
                alt={person.alt}
                className="h-[18px] w-[18px] rounded-full object-cover"
                style={{ border: `1.5px solid ${p.bg}` }}
              />
            ))}
          </div>
          <span className="truncate">Followed by Maya, Kai, and 12 others</span>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 7. WHO TO FOLLOW & REPOST ROW                                              */
/* -------------------------------------------------------------------------- */
export function WhoToFollowScreen({
  media,
  identity,
  theme,
  onIdentityChange,
  onUploadPfp,
}: XScreenProps) {
  const p = X_PALETTES[theme];

  return (
    <div
      className="x-mockup-surface x-font w-full"
      style={{ backgroundColor: p.bg, color: p.text }}
    >
      <div className="p-4">
        <div
          className="overflow-hidden rounded-2xl border"
          style={{ backgroundColor: p.bgSecondary, borderColor: p.border }}
        >
          <div className="px-4 pt-3 pb-2 text-[17px] font-extrabold">Who to follow</div>

          <div className="flex items-center justify-between gap-3 px-4 py-2.5">
            <div className="flex min-w-0 items-center gap-3">
              <img
                src={OTHER_PEOPLE_AVATARS.maya}
                alt="Maya Lin"
                className="h-10 w-10 shrink-0 rounded-full object-cover"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1 text-[14px] font-bold">
                  <span className="truncate">Maya Lin</span>
                  <VerifiedIcon type="blue" size={14} checkColor={p.bgSecondary} />
                </div>
                <div className="truncate text-[13px]" style={{ color: p.muted }}>
                  @mayabuilds
                </div>
              </div>
            </div>
            <span
              className="shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-bold"
              style={{ backgroundColor: p.buttonBg, color: p.buttonText }}
            >
              Follow
            </span>
          </div>

          <div
            className="flex items-center justify-between gap-3 px-4 py-2.5"
            style={{ backgroundColor: p.hover }}
          >
            <div className="flex min-w-0 items-center gap-3">
              <XAvatar media={media} identity={identity} size={40} onUploadPfp={onUploadPfp} />
              <div className="min-w-0">
                <div className="flex items-center gap-1 text-[14px] font-bold">
                  <InlineText
                    value={identity.displayName}
                    onSave={onIdentityChange ? (displayName) => onIdentityChange({ displayName }) : undefined}
                    className="truncate"
                  />
                  <VerifiedIcon
                    type={identity.verified}
                    size={15}
                    checkColor={p.hover}
                    onClick={
                      onIdentityChange
                        ? () => onIdentityChange({ verified: nextBadge(identity.verified) })
                        : undefined
                    }
                  />
                </div>
                <div className="truncate text-[13px]" style={{ color: p.muted }}>
                  @{identity.handle}
                </div>
              </div>
            </div>
            <span
              className="shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-bold"
              style={{ backgroundColor: p.buttonBg, color: p.buttonText }}
            >
              Follow
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 px-4 py-2.5 pb-3.5">
            <div className="flex min-w-0 items-center gap-3">
              <img
                src={OTHER_PEOPLE_AVATARS.typeSystems}
                alt="Type Systems"
                className="h-10 w-10 shrink-0 rounded-full object-cover"
              />
              <div className="min-w-0">
                <div className="truncate text-[14px] font-bold">Type Systems</div>
                <div className="truncate text-[13px]" style={{ color: p.muted }}>
                  @typesystems
                </div>
              </div>
            </div>
            <span
              className="shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-bold"
              style={{ backgroundColor: p.buttonBg, color: p.buttonText }}
            >
              Follow
            </span>
          </div>
        </div>
      </div>

      <div
        className="flex items-center gap-3 px-4 py-3"
        style={{ borderTop: `1px solid ${p.border}` }}
      >
        <Repeat2 className="h-4 w-4 shrink-0 text-[#00BA7C]" />
        <XAvatar media={media} identity={identity} size={32} onUploadPfp={onUploadPfp} />
        <div className="min-w-0 flex-1 text-[13px]">
          <strong className="font-bold">{identity.displayName}</strong>{' '}
          <span style={{ color: p.muted }}>reposted your launch thread · 18m</span>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 8. MICRO-SCALE & THEME STRESS-TEST STRIP                                   */
/* -------------------------------------------------------------------------- */
export function StressTestScreen({ media, identity, onUploadPfp }: XScreenProps) {
  const sizes = [134, 64, 40, 32, 24];
  const bands: { key: XTheme; label: string; hex: string; text: string; muted: string }[] = [
    { key: 'light', label: 'Light', hex: '#FFFFFF', text: '#0F1419', muted: '#536471' },
    { key: 'dim', label: 'Dim', hex: '#15202B', text: '#F7F9F9', muted: '#8B98A5' },
    { key: 'dark', label: 'Lights Out', hex: '#000000', text: '#E7E9EA', muted: '#71767B' },
  ];

  return (
    <div className="grid grid-cols-1 divide-y divide-[#242429] md:grid-cols-3 md:divide-x md:divide-y-0">
      {bands.map((band) => (
        <div
          key={band.key}
          className="flex flex-col items-center justify-between gap-5 px-5 py-6"
          style={{ backgroundColor: band.hex, color: band.text }}
        >
          <div className="flex w-full items-center justify-between">
            <span className="text-[12px] font-bold">{band.label}</span>
            <span className="font-mono text-[10px]" style={{ color: band.muted }}>
              {band.hex}
            </span>
          </div>

          <div className="flex flex-wrap items-end justify-center gap-4">
            {sizes.map((sz) => (
              <div key={sz} className="flex flex-col items-center gap-2">
                <XAvatar media={media} identity={identity} size={sz} onUploadPfp={onUploadPfp} />
                <span className="font-mono text-[10px] tabular-nums" style={{ color: band.muted }}>
                  {sz}px
                </span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function renderXScreen(id: ScreenId, props: XScreenProps): ReactNode {
  switch (id) {
    case 'desktop-profile':
      return <DesktopProfileScreen {...props} />;
    case 'mobile-profile':
      return <MobileProfileScreen {...props} />;
    case 'home-feed':
      return <HomeFeedScreen {...props} />;
    case 'reply-thread':
      return <ReplyThreadScreen {...props} />;
    case 'direct-messages':
      return <DirectMessagesScreen {...props} />;
    case 'hover-card':
      return <HoverCardScreen {...props} />;
    case 'who-to-follow':
      return <WhoToFollowScreen {...props} />;
    case 'stress-test':
      return <StressTestScreen {...props} />;
  }
}
