# Master Build Prompt: Vector Avatar Studio & X (Twitter) Mockup Generator

Copy and paste the entire prompt below into your AI coding tool (v0, Cursor, Bolt, Lovable, etc.) and attach your two reference images alongside it so the builder matches the exact bold monoline ink style.

---

## Prompt

Build a single, unified, production-grade web application called **PersonaKit** (or a clean brand mark) that combines two tightly interconnected tools into one workspace:

1. **Vector Avatar Studio:** A modular, layered SVG character customizer (NOT AI image generation) inspired directly by the two attached reference illustrations.
2. **X (Twitter) Live Mockup & Preview Studio:** A multi-surface preview environment where any created avatar (or uploaded image) and banner automatically populate across every real-world X/Twitter screen, in both **Mobile & Desktop** layouts and **Light & Dark (Lights Out) modes**.

Use a **dark-mode-first, Vercel / shadcn/ui aesthetic** (`#09090B` obsidian background, `#111113` / `#18181B` elevated surfaces, crisp `1px solid #27272A` hairline borders, `#FAFAFA` primary text, `#A1A1AA` muted text, subtle `#EA580C` / `#FF5500` burnt-orange accent for active states and highlights, `Inter` / `Geist` sans-serif typography, and `JetBrains Mono` / `Geist Mono` for numeric controls and specs). Use smooth, understated transitions, clean segmented controls, keyboard-accessible tooltips, and zero visual clutter.

---

### 1. Visual Art Style & Character DNA (Reference Spec)

Match the exact visual aesthetic of the two attached reference images across every SVG layer in the Avatar Studio:

* **Linework & Fill Style:** Bold, smooth, slightly rounded uniform-to-gently-tapered solid black ink outlines (`stroke="#111111"`, `stroke-width` scaled consistently around `3.5px–4.5px` on a `500x500` SVG viewBox, `stroke-linecap="round"`, `stroke-linejoin="round"`).
* **High-Contrast Flat Palette:** Crisp pure white / warm off-white skin (`#FFFFFF` or selectable subtle warm paper tint `#FAF9F6`), deep solid black (`#111111`) hair, hats, hoodies, and sunglasses, and a **single crisp flat black cast shadow** tucked cleanly underneath the chin/jawline.
* **No Realistic Clutter:** Strictly **NO** soft gradients, **NO** airbrushed shading, **NO** cheek blush, **NO** realistic pores/hatching, and **NO** complex fabric creases.
* **Signature Accent Pop:** One intentional, customizable accent color (defaulting to warm burnt orange `#E05322` / `#EA580C`) applied selectively to eyewear frames, a beanie woven tag, a tiny glasses hinge pin, or a small collar detail.
* **Canvas Background:** Light, solid, flat warm off-white (`#F7F6F3` default) or user-selectable neutral/dark/transparent background inside the avatar itself—contrasting sharply inside the dark Vercel/shadcn app shell.

---

### 2. Navigation & Seamless Interconnection

Provide a sleek, sticky **top navigation bar** (`56px` height, `#09090B` with subtle backdrop blur and `1px` bottom border) containing:

* **Left:** Minimal geometric logo mark + app title.
* **Center:** Prominent segmented mode switcher (pill tab bar):
  * `Avatar Studio` (Customize SVG character)
  * `X Mockup Preview` (Live multi-screen Twitter preview)
* **Right:**
  * Contextual primary action button that interconnects the two tools:
    * When inside **Avatar Studio:** `"Preview on X →"` button (automatically rasterizes/syncs the live SVG avatar directly into the X Mockup state and switches views instantly with zero data loss).
    * When inside **X Mockup Preview:** `"Edit Avatar"` / `"Create Avatar"` button (redirects straight back to the Avatar Studio with current state intact).
  * `"Export"` dropdown (`Download Avatar PNG (1024×1024)`, `Download Avatar SVG`, `Copy Data URL`).

Use a shared React state/context (persisted to `localStorage`) so edits made in either tool are instantly reflected across both views.

---

### 3. Feature 1: Modular SVG Avatar Studio

Use a clean **3-column desktop IDE layout** (responsive drawer/tabs on mobile):

* **Left Sidebar (`260px`):** Category navigation rail with clean Lucide icons:
  1. **Angle & Pose** (Face angle, horizontal flip, draggable positioning)
  2. **Face & Jaw** (Face structure, jawline roundness, ears, neck)
  3. **Hair** (Curly, messy short, buzz/cropped, textured fringe, slicked, peeking curls under beanie, bald/hidden)
  4. **Eyes & Brows** (Alert dot/oval eyes, calm focused eyes, brow thickness & tilt)
  5. **Expression / Mouth** (Neutral straight line, subtle relaxed flat smile, slight smirk toggle, calm closed mouth—default to a **clean, natural neutral/slight smile**, NOT an awkward smirk)
  6. **Eyewear** (None, round acetate frames, chunky rectangular sunglasses with white diagonal specular slashes, sleek rounded shades, thin geometric frames)
  7. **Wearables & Headwear** (None, smooth cuffed fisherman beanie, low-profile cap, solid crewneck tee, structured hoodie silhouette, mock-neck/turtleneck, open overshirt)
  8. **Accent & Highlight** (Toggle on/off small highlight elements: beanie woven tag, temple hinge dot, diagonal lens reflection slashes, minimal cheek/ear cross mark `+`, headphone indicator dot)
  9. **Colors & Canvas** (Accent color picker with presets like Burnt Orange `#E05322`, Electric Blue, Emerald, Monochrome Black, White; Background color picker including `#F7F6F3`, `#FFFFFF`, `#F3F4F6`, `#111111`, Transparent)
* **Center Stage (Live Interactive Canvas):**
  * Centered `500×500` SVG preview frame with a subtle grid/dot canvas backdrop behind it.
  * **Draggable / Repositionable:** Users can drag the character directly inside the circular or square crop area (X/Y offset sliders + mouse/touch drag) and adjust **Zoom / Scale** (`0.8x` to `1.4x`) with a **Reset Position** button.
  * **Face Angle Control:** Toggle smoothly between `Left 3/4`, `Front`, and `Right 3/4` perspective (shifting inner facial features, ears, and headwear perspective via clean SVG transform offsets and angle-specific paths).
  * **Quick Overlay Toggle:** Button to toggle a **Circular Avatar Crop Guide** and **Safe Zone Ring** right over the canvas.
  * **Toolbar Below Canvas:** `Randomize` (smart cohesive combos), `Undo / Redo`, `Flip Horizontal`, `Zoom Slider`, and `Copy SVG`.
* **Right Inspector Panel (`300px`):**
  * Crisp thumbnail grid of selectable options for the active category (rendered as mini SVG previews in the same monoline style).
  * Fine-tune sliders (Stroke Weight `2.5–6px`, Head Angle Offset, Eye/Brow Vertical Position, Accent Size).
  * Toggle switches for individual highlight elements (e.g., `Show Lens Glare`, `Show Beanie Tag`, `Show Chin Shadow`, `Show Accent Pin`).

---

### 4. Feature 2: X (Twitter) Live Mockup & Preview Studio

A dedicated, realistic preview environment so users can inspect how their **avatar + banner** perform in every real X surface before publishing.

#### Left Control Panel (`280px` collapsible sidebar):
* **Avatar Source:**
  * Shows the currently synced avatar from **Avatar Studio** with a `"Customize in Studio"` button.
  * Also includes a **Drag & Drop / Upload Image** zone (`PNG`, `JPG`, `WebP`) so users can upload *any* custom PFP and instantly preview it everywhere, plus a toggle to switch back to their created studio avatar.
* **Banner Source:**
  * **Drag & Drop / Upload Banner** (`1500×500` recommended, with built-in crop/drag adjustment and safe-zone overlay toggle showing X's mobile & desktop avatar overlap).
  * Option to pick a quick placeholder solid/grid background if no banner is uploaded yet.
* **Profile Metadata Inputs (Live-updating across all screens):**
  * Display Name, `@handle`, Verified Checkmark toggle (Blue / Gold / None), Bio text, Website link, Location, Followers / Following counts.
* **Sample Tweet / Chat Content Inputs:**
  * Editable sample tweet text (with optional image attachment preview) and DM message snippet.

#### Top Preview Toolbar:
* **Device Switcher:** `All Views Grid` | `Desktop` | `Mobile`
* **X Theme Mode Switcher:** `X Light` (`#FFFFFF`) | `X Dim` (`#15202B`) | `X Lights Out / Dark` (`#000000`) — *Note: Keep the outer app UI in the dark Vercel/shadcn theme while only the mockup screens switch between X Light, Dim, and Dark.*
* **Overlay Toggle:** `Show Banner Safe Zones` (highlights the exact bottom-left avatar overlap area on X).

#### Multi-Screen Preview Grid (Synchronized Live):
When one avatar or banner is updated/uploaded, **every** screen below updates instantly in real time:

1. **Profile Header View (Desktop & Mobile):** Full `3:1` banner, overlapping circular avatar with accurate ring border, display name, handle, bio, link, and follower stats.
2. **Timeline / Home Feed Tweet:** Realistic tweet card showing how the avatar reads at standard **`40px–48px`** feed size alongside a name, verified badge, timestamp, body text, and engagement bar.
3. **Thread / Reply View:** Nested reply showing the small avatar connected by the vertical thread line.
4. **Search Results / "Who to Follow" Sidebar Card:** Compact list item showing avatar legibility at small **`36px–40px`** scale next to a Follow button.
5. **Direct Message (DM) / Chat View:** Conversation list preview + active chat bubble header showing the avatar at **`32px–36px`** tiny chat scale.
6. **Notification / Mention Row:** Smallest real-world **`32px`** circular avatar preview showing whether the silhouette stays crisp and recognizable.

#### Maximize / Focus Modal:
* Every single preview card has a subtle **Maximize (`Maximize2` icon) button** on hover (or click-to-expand).
* Clicking it opens a clean, distraction-free **Full-Focus Modal** displaying that exact screen at crisp high resolution with quick toggles right inside the modal for `Desktop / Mobile`, `Light / Dim / Dark`, and `Zoom (100% / 150%)`, plus `Esc` to close and left/right arrows to cycle between screens.

---

### 5. Technical Stack & Quality Requirements

* **Framework:** React + TypeScript + Tailwind CSS + `lucide-react` icons + shadcn/ui-style components (Tabs, Sliders, Switches, Dialog/Modal, DropdownMenu, Tooltip, Segmented Control).
* **Export Engine:** Real client-side SVG-to-Canvas rasterization so `"Download Avatar PNG"` exports a razor-sharp `1024×1024` image (with optional transparent or colored background) and `"Download Avatar SVG"` exports clean, optimized vector markup with zero external dependencies.
* **Single Source of Truth:** Clean TypeScript interfaces for `AvatarConfig`, `XProfileConfig`, and `PreviewSettings` shared across both views and persisted in `localStorage`.
* **Performance & Responsiveness:** Smooth 60fps dragging/sliders, crisp SVG rendering at all zoom levels, zero placeholder "TODO" buttons, and full mobile responsiveness.