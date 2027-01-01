import { useRef, useState, type ChangeEvent, type RefObject } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Clipboard,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  CompareMediaSlot,
  CompareVariant,
  MediaAssetState,
  MediaTransform,
  PostStudioState,
} from '../../types';
import {
  DEFAULT_MEDIA_TRANSFORM,
  remapPostMediaTransformsOnRemove,
  remapPostMediaTransformsOnReorder,
} from '../../types';
import {
  createImageBlobFromFile,
  readImagesFromSystemClipboard,
  type ExtractedClipboardImage,
} from '../../utils/clipboardImages';
import { AnchoredPortalMenu } from '../ui/AnchoredPortalMenu';

export interface CompareVariantMediaEditorProps {
  variant: CompareVariant;
  variantIndex: number;
  media: MediaAssetState;
  postState: PostStudioState;
  onUploadSlot: (variantId: string, slot: CompareMediaSlot, file: File) => void;
  onApplyImages: (
    variantIds: string[],
    images: ExtractedClipboardImage[],
    explicitSlot?: CompareMediaSlot
  ) => void;
  onClearSlot: (variantId: string, slot: CompareMediaSlot) => void;
  onResetSlot: (variantIds: string[], slot: CompareMediaSlot) => void;
  onUpdateSlides: (
    variantId: string,
    nextSlides: string[],
    label: string,
    nextTransforms?: Record<number, MediaTransform> | null
  ) => void;
  onNotify: (msg: string) => void;
}

interface SlotRowProps {
  label: string;
  aspect: string;
  url: string | undefined;
  isCustom: boolean;
  isCleared: boolean;
  rounded?: 'circle' | 'square' | 'wide';
  onUpload: (file: File) => void;
  onPaste: () => void;
  onClear: () => void;
  onReset: () => void;
}

function VariantMediaSlotRow({
  label,
  aspect,
  url,
  isCustom,
  isCleared,
  rounded = 'square',
  onUpload,
  onPaste,
  onClear,
  onReset,
}: SlotRowProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const thumbClass =
    rounded === 'circle'
      ? 'h-9 w-9 rounded-full'
      : rounded === 'wide'
      ? 'h-9 w-16 rounded-[6px]'
      : 'h-9 w-11 rounded-[6px]';

  return (
    <div className="space-y-2 rounded-[10px] border border-[var(--xs-border)] bg-[var(--xs-surface-alt)]/60 p-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="xs-ui-caption truncate font-medium text-[var(--xs-text)]">{label}</span>
          <span className="font-mono text-[10px] tabular-nums text-[var(--xs-text-muted)]">{aspect}</span>
        </div>
        <span
          className={`inline-flex items-center gap-1 font-mono text-[10px] ${
            isCustom ? 'text-[var(--xs-accent-text)]' : 'text-[var(--xs-text-muted)]'
          }`}
        >
          {isCustom && (
            <span className="h-1.5 w-1.5 rounded-full bg-[#3B82F6]" aria-hidden="true" />
          )}
          {isCleared ? 'Cleared' : isCustom ? 'Custom' : 'Inherited'}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          title={`Upload ${label.toLowerCase()}`}
          className={`relative shrink-0 overflow-hidden border border-[var(--xs-border)] bg-[var(--xs-surface-sunken)] ${thumbClass}`}
        >
          {url ? (
            <img
              src={url}
              alt={label}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="flex h-full w-full items-center justify-center text-[10px] text-[var(--xs-text-muted)]">
              —
            </span>
          )}
        </button>

        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="inline-flex h-7 items-center gap-1 rounded-[7px] bg-[var(--xs-hover)] px-2 text-[11px] font-medium text-[var(--xs-text)] transition-colors hover:bg-[var(--xs-active)]"
          >
            <Upload className="h-3.5 w-3.5 text-[var(--xs-text-secondary)]" strokeWidth={1.5} />
            <span>Upload</span>
          </button>
          <button
            type="button"
            onClick={onPaste}
            title={`Paste ${label.toLowerCase()}`}
            className="inline-flex h-7 items-center gap-1 rounded-[7px] bg-[var(--xs-hover)] px-2 text-[11px] font-medium text-[var(--xs-text-body)] transition-colors hover:bg-[var(--xs-active)] hover:text-[var(--xs-text)]"
          >
            <Clipboard className="h-3.5 w-3.5 text-[var(--xs-text-secondary)]" strokeWidth={1.5} />
            <span>Paste</span>
          </button>
          <button
            type="button"
            disabled={isCleared && !url}
            onClick={onClear}
            title={`Clear ${label.toLowerCase()}`}
            aria-label={`Clear ${label}`}
            className="inline-flex h-7 w-7 items-center justify-center rounded-[7px] text-[var(--xs-text-muted)] transition-colors hover:bg-[var(--xs-hover)] hover:text-[var(--xs-danger-text)] disabled:opacity-30"
          >
            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
          {isCustom && (
            <button
              type="button"
              onClick={onReset}
              title="Reset to inherited"
              aria-label={`Reset ${label}`}
              className="inline-flex h-7 items-center gap-1 rounded-[7px] px-1.5 text-[11px] font-medium text-[var(--xs-text-secondary)] transition-colors hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]"
            >
              <RotateCcw className="h-3 w-3" strokeWidth={1.5} />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif,image/avif"
        className="hidden"
        onChange={(e: ChangeEvent<HTMLInputElement>) => {
          const f = e.target.files?.[0];
          if (f) onUpload(f);
          e.target.value = '';
        }}
      />
    </div>
  );
}

export function CompareVariantMediaEditor({
  variant,
  variantIndex,
  media,
  postState,
  onUploadSlot,
  onApplyImages,
  onClearSlot,
  onResetSlot,
  onUpdateSlides,
  onNotify,
}: CompareVariantMediaEditorProps) {
  const slideAddRef = useRef<HTMLInputElement | null>(null);
  const slideReplaceRefs = useRef<Record<number, HTMLInputElement | null>>({});
  const [busySlot, setBusySlot] = useState<string | null>(null);

  const o = variant.overrides;
  const tag = `#${String(variantIndex + 1).padStart(2, '0')}`;
  const isCarousel = variant.formatType === 'carousel';
  const showArticle = variant.formatType === 'article' || o.articleCoverUrl !== undefined;
  const showLink = variant.formatType === 'link-card' || o.linkImageUrl !== undefined;

  const avatarCustom = o.avatarUrl !== undefined;
  const avatarCleared = o.avatarUrl === '';
  const avatarUrl = avatarCustom ? o.avatarUrl : media.pfpUrl;

  const bannerCustom = o.bannerUrl !== undefined;
  const bannerCleared = o.bannerUrl === '';
  const bannerUrl = bannerCustom ? o.bannerUrl : media.bannerUrl;

  const postCustom = o.postMediaUrls !== undefined;
  const postCleared = Array.isArray(o.postMediaUrls) && o.postMediaUrls.length === 0;
  const effectiveSlides = postCustom
    ? [...(o.postMediaUrls ?? [])]
    : postState.carouselSlides.map((s) => s.url);
  const effectivePostUrl = postCustom
    ? o.postMediaUrls?.[0]
    : postState.singleMedia.url ?? media.postImageUrl ?? postState.carouselSlides[0]?.url;

  const articleCustom = o.articleCoverUrl !== undefined;
  const articleCleared = o.articleCoverUrl === '';
  const articleUrl = articleCustom ? o.articleCoverUrl : postState.article.coverUrl;

  const linkCustom = o.linkImageUrl !== undefined;
  const linkCleared = o.linkImageUrl === '';
  const linkUrl = linkCustom ? o.linkImageUrl : postState.linkCard.imageUrl;

  const pasteInto = async (slot: CompareMediaSlot, label: string) => {
    setBusySlot(slot);
    try {
      const res = await readImagesFromSystemClipboard();
      if (res.images.length === 0) {
        onNotify(res.warning || 'Press Ctrl+V / Cmd+V to paste');
        return;
      }
      if (slot === 'post' && isCarousel) {
        const next = postCustom ? [...(o.postMediaUrls ?? [])] : [...effectiveSlides];
        next.push(...res.images.map((i) => i.url));
        onUpdateSlides(variant.id, next, `Add ${tag} Slides`);
        onNotify(`${tag} added ${res.images.length} slide${res.images.length > 1 ? 's' : ''}`);
      } else {
        onApplyImages([variant.id], [res.images[0]], slot);
        onNotify(`${tag} ${label} updated`);
      }
    } finally {
      setBusySlot(null);
    }
  };

  const handleAddSlides = async (files: FileList | File[]) => {
    const imgs = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (imgs.length === 0) return;
    try {
      const created = await Promise.all(imgs.map((f) => createImageBlobFromFile(f)));
      const next = [...effectiveSlides, ...created.map((c) => c.url)];
      onUpdateSlides(variant.id, next, `Add ${tag} Slides`);
      onNotify(`${tag} added ${created.length} slide${created.length > 1 ? 's' : ''}`);
    } catch {
      onNotify('Could not read slide image');
    }
  };

  const handleReplaceSlide = async (idx: number, file: File) => {
    try {
      const img = await createImageBlobFromFile(file);
      const next = [...effectiveSlides];
      next[idx] = img.url;
      const nextTransforms = {
        ...(o.postMediaTransforms ?? {}),
        [idx]: { ...DEFAULT_MEDIA_TRANSFORM },
      };
      onUpdateSlides(variant.id, next, `Replace ${tag} Slide ${idx + 1}`, nextTransforms);
      onNotify(`${tag} slide ${idx + 1} updated`);
    } catch {
      onNotify('Could not read slide image');
    }
  };

  const handleMoveSlide = (from: number, to: number) => {
    if (to < 0 || to >= effectiveSlides.length || from === to) return;
    const next = [...effectiveSlides];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    const nextTransforms = remapPostMediaTransformsOnReorder(
      o.postMediaTransforms,
      from,
      to,
      effectiveSlides.length
    );
    onUpdateSlides(variant.id, next, `Reorder ${tag} Slides`, nextTransforms ?? null);
  };

  const handleRemoveSlide = (idx: number) => {
    const next = effectiveSlides.filter((_, i) => i !== idx);
    const nextTransforms = remapPostMediaTransformsOnRemove(o.postMediaTransforms, idx);
    onUpdateSlides(variant.id, next, `Remove ${tag} Slide ${idx + 1}`, nextTransforms ?? null);
  };

  return (
    <div className="space-y-2.5" aria-busy={busySlot !== null}>
      <VariantMediaSlotRow
        label="Avatar"
        aspect="1:1"
        url={avatarUrl}
        isCustom={avatarCustom}
        isCleared={avatarCleared}
        rounded="circle"
        onUpload={(f) => onUploadSlot(variant.id, 'avatar', f)}
        onPaste={() => void pasteInto('avatar', 'avatar')}
        onClear={() => onClearSlot(variant.id, 'avatar')}
        onReset={() => onResetSlot([variant.id], 'avatar')}
      />

      <VariantMediaSlotRow
        label="Banner"
        aspect="3:1"
        url={bannerUrl}
        isCustom={bannerCustom}
        isCleared={bannerCleared}
        rounded="wide"
        onUpload={(f) => onUploadSlot(variant.id, 'banner', f)}
        onPaste={() => void pasteInto('banner', 'banner')}
        onClear={() => onClearSlot(variant.id, 'banner')}
        onReset={() => onResetSlot([variant.id], 'banner')}
      />

      {isCarousel ? (
        <div className="space-y-2 rounded-[10px] border border-[var(--xs-border)] bg-[var(--xs-surface-alt)]/60 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="xs-ui-caption font-medium text-[var(--xs-text)]">Slides</span>
              <span className="font-mono text-[10px] tabular-nums text-[var(--xs-text-muted)]">
                {effectiveSlides.length}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1 font-mono text-[10px] ${
                  postCustom ? 'text-[var(--xs-accent-text)]' : 'text-[var(--xs-text-muted)]'
                }`}
              >
                {postCustom && (
                  <span className="h-1.5 w-1.5 rounded-full bg-[#3B82F6]" aria-hidden="true" />
                )}
                {postCleared ? 'Cleared' : postCustom ? 'Custom' : 'Inherited'}
              </span>
              {postCustom && (
                <button
                  type="button"
                  onClick={() => onResetSlot([variant.id], 'post')}
                  className="inline-flex h-6 items-center gap-1 rounded-[6px] px-1.5 text-[10px] font-medium text-[var(--xs-text-secondary)] hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]"
                >
                  <RotateCcw className="h-2.5 w-2.5" strokeWidth={1.5} />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => slideAddRef.current?.click()}
              className="inline-flex h-7 flex-1 items-center justify-center gap-1 rounded-[7px] border border-dashed border-[var(--xs-border-dashed)] bg-[var(--xs-surface-sunken)] px-2 text-[11px] font-medium text-[var(--xs-text-body)] hover:border-[var(--xs-border-strong)] hover:bg-[var(--xs-hover)]"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Add slide</span>
            </button>
            <button
              type="button"
              onClick={() => void pasteInto('post', 'slides')}
              className="inline-flex h-7 items-center gap-1 rounded-[7px] bg-[var(--xs-hover)] px-2.5 text-[11px] font-medium text-[var(--xs-text-body)] hover:bg-[var(--xs-active)] hover:text-[var(--xs-text)]"
            >
              <Clipboard className="h-3.5 w-3.5 text-[var(--xs-text-secondary)]" strokeWidth={1.5} />
              <span>Paste</span>
            </button>
          </div>
          <input
            ref={slideAddRef}
            type="file"
            multiple
            accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif,image/avif"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) void handleAddSlides(e.target.files);
              e.target.value = '';
            }}
          />

          {effectiveSlides.length > 0 && (
            <div className="space-y-1">
              {effectiveSlides.map((slideUrl, idx) => (
                <div
                  key={`${variant.id}-slide-${idx}`}
                  className="flex items-center gap-1.5 rounded-[7px] border border-[var(--xs-border)] bg-[var(--xs-surface-sunken)] p-1"
                >
                  <span className="xs-mono-tech w-4 text-center text-[10px] text-[var(--xs-text-muted)]">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <img
                    src={slideUrl}
                    alt={`Slide ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="h-7 w-7 shrink-0 rounded-[4px] border border-[var(--xs-border)] object-cover"
                  />
                  <div className="ml-auto flex items-center gap-0.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMoveSlide(idx, idx - 1)}
                      title="Move left"
                      aria-label="Move slide earlier"
                      className="inline-flex h-5 w-5 items-center justify-center rounded text-[var(--xs-text-secondary)] hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)] disabled:opacity-25"
                    >
                      <ArrowLeft className="h-3 w-3" strokeWidth={1.5} />
                    </button>
                    <button
                      type="button"
                      disabled={idx === effectiveSlides.length - 1}
                      onClick={() => handleMoveSlide(idx, idx + 1)}
                      title="Move right"
                      aria-label="Move slide later"
                      className="inline-flex h-5 w-5 items-center justify-center rounded text-[var(--xs-text-secondary)] hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)] disabled:opacity-25"
                    >
                      <ArrowRight className="h-3 w-3" strokeWidth={1.5} />
                    </button>
                    <button
                      type="button"
                      onClick={() => slideReplaceRefs.current[idx]?.click()}
                      title="Replace slide"
                      aria-label="Replace slide"
                      className="inline-flex h-5 w-5 items-center justify-center rounded text-[var(--xs-text-secondary)] hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]"
                    >
                      <RefreshCw className="h-2.5 w-2.5" strokeWidth={1.5} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveSlide(idx)}
                      title="Remove slide"
                      aria-label="Remove slide"
                      className="inline-flex h-5 w-5 items-center justify-center rounded text-[var(--xs-text-muted)] hover:bg-[var(--xs-hover)] hover:text-[var(--xs-danger-text)]"
                    >
                      <Trash2 className="h-2.5 w-2.5" strokeWidth={1.5} />
                    </button>
                  </div>
                  <input
                    ref={(el) => {
                      slideReplaceRefs.current[idx] = el;
                    }}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif,image/avif"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleReplaceSlide(idx, f);
                      e.target.value = '';
                    }}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <VariantMediaSlotRow
          label="Post media"
          aspect="Feed"
          url={effectivePostUrl}
          isCustom={postCustom}
          isCleared={postCleared}
          rounded="square"
          onUpload={(f) => onUploadSlot(variant.id, 'post', f)}
          onPaste={() => void pasteInto('post', 'post media')}
          onClear={() => onClearSlot(variant.id, 'post')}
          onReset={() => onResetSlot([variant.id], 'post')}
        />
      )}

      {showArticle && (
        <VariantMediaSlotRow
          label="Article cover"
          aspect="16:9"
          url={articleUrl}
          isCustom={articleCustom}
          isCleared={articleCleared}
          rounded="wide"
          onUpload={(f) => onUploadSlot(variant.id, 'articleCover', f)}
          onPaste={() => void pasteInto('articleCover', 'article cover')}
          onClear={() => onClearSlot(variant.id, 'articleCover')}
          onReset={() => onResetSlot([variant.id], 'articleCover')}
        />
      )}

      {showLink && (
        <VariantMediaSlotRow
          label="Link preview"
          aspect="1.91:1"
          url={linkUrl}
          isCustom={linkCustom}
          isCleared={linkCleared}
          rounded="wide"
          onUpload={(f) => onUploadSlot(variant.id, 'linkImage', f)}
          onPaste={() => void pasteInto('linkImage', 'link preview')}
          onClear={() => onClearSlot(variant.id, 'linkImage')}
          onReset={() => onResetSlot([variant.id], 'linkImage')}
        />
      )}
    </div>
  );
}

export interface CompareVariantMediaPopoverProps extends CompareVariantMediaEditorProps {
  open: boolean;
  anchorRef: RefObject<HTMLElement | null>;
  onClose: () => void;
}

export function CompareVariantMediaPopover({
  open,
  anchorRef,
  onClose,
  ...editorProps
}: CompareVariantMediaPopoverProps) {
  const tag = `#${String(editorProps.variantIndex + 1).padStart(2, '0')}`;

  return (
    <AnchoredPortalMenu
      open={open}
      anchorRef={anchorRef}
      onClose={onClose}
      align="end"
      side="bottom"
      offset={6}
      zIndexClass="z-[120]"
      role="dialog"
      ariaLabel={`${tag} Media`}
      className="xs-popover flex max-h-[min(520px,calc(100vh-24px))] w-[296px] flex-col rounded-xl backdrop-blur-xl"
    >
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-[var(--xs-border)] px-3">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="xs-mono-tech text-[11px] font-medium text-[var(--xs-accent-text)]">{tag}</span>
          <span className="xs-ui-label truncate text-[var(--xs-text)]">Media</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close media popover"
          className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] text-[var(--xs-text-muted)] transition-colors hover:bg-[var(--xs-hover)] hover:text-[var(--xs-text)]"
        >
          <X className="h-3.5 w-3.5" strokeWidth={1.5} />
        </button>
      </div>
      <div className="xs-scroll min-h-0 flex-1 overflow-y-auto p-2.5">
        <CompareVariantMediaEditor {...editorProps} />
      </div>
    </AnchoredPortalMenu>
  );
}
