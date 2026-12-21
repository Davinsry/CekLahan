# DESIGN.md: CekLahan Visual & Interaction Direction

Dial: ENERGY 2 / RHYTHM 2 / MOTION 1

## Design Read

Reading this as: Civic geospatial inspection workspace for Indonesian homebuyers and land evaluators, in a warm cartographic Earth & Ink editorial style with Surveyor Night dark parity, dial ENERGY 2 / RHYTHM 2 / MOTION 1.

## Identity & Character

- **Product Name:** CekLahan
- **Visual Metaphor:** Indonesian topographic field sheet meets modern civic inspection tool. Calm opaque surfaces let colorful GIS risk overlays (flood, earthquake, landslide, geology) and satellite imagery remain the visual hero without competing chrome.
- **Identity Motif:** Topographic datum pin (concentric contour arc around a crosshair center) paired with crisp tabular coordinate and currency typography (`IBM Plex Mono`) for spatial and financial measurements only.
- **Logo Treatment:** Text wordmark `CekLahan` in `Plus Jakarta Sans` Bold paired with the geometric topographic datum mark.

## Color System

Strictly 2 core colors + 1 accent + warm/slate neutrals + functional action feedback (blue copy CTA -> light-green copied check) + semantic status badges (always paired with icon + text label for color-blind clarity).

### Light Mode (Default: Earth & Ink Paper)
- Canvas / Map Backdrop: `#E9E6DF`
- Surface Primary (Floating Cards / Controls): `#F9F8F6`
- Surface Elevated (Inner Cards / Active Controls): `#FFFFFF`
- Surface Recessed (Inputs / Secondary Tiles): `#F1EEE8`
- Ink Primary: `#152026`
- Ink Secondary: `#47555E`
- Border Subtle: `#DDD8CE`
- Border Interactive: `#979084`
- Brand Core (Deep Rimba Teal): `#17594A` (hover `#114539`, text on brand `#FFFFFF`)
- Brand Soft Tint: `#E3F0EC` (text `#114539`)
- Deliberate Accent (Terracotta Ochre): `#B45309` (text on accent `#FFFFFF`)

### Dark Mode (Surveyor Night, full parity via theme toggle + OpenFreeMap Dark OSM vector basemap)
- Canvas / Map Backdrop: `#0C0E10`
- Surface Primary: `#121518`
- Surface Elevated: `#171B1F`
- Surface Recessed: `#1B1F23`
- Ink Primary: `#F4F5F6`
- Ink Secondary: `#A1AAB2`
- Border Subtle: `#252B31`
- Border Interactive: `#3E4752`
- Brand Core: `#1D6F5C` (hover `#24856E`, text on brand `#FFFFFF`)
- Brand Soft Tint: `#14322B` (text `#8EE3CC`)
- Brand Text (links & active labels on dark): `#8EE3CC`
- Deliberate Accent: `#D97724` (text on accent `#11181C`)
- Copy Link CTA: `#2563EB` (`#FFFFFF` icon) idle -> `#86EFAC` (`#064E3B` checkmark) for 2.2s after copy

### Semantic Risk & Status Tokens (always with text label + geometric icon)
- Low / Safe (Rendah): Light `#166534` on `#DCFCE7` | Dark `#86EFAC` on `#143523`
- Medium / Caution (Sedang): Light `#92400E` on `#FEF3C7` | Dark `#FCD34D` on `#3D2908`
- High / Hazard (Tinggi): Light `#991B1B` on `#FEE2E2` | Dark `#FCA5A5` on `#3F1517`
- Unavailable / Neutral (Tidak Tersedia): Light `#374151` on `#E5E7EB` | Dark `#CBD5E1` on `#232930`

## Typography

- **Primary UI & Headings:** `Plus Jakarta Sans`, designed in Indonesia (Tokotype), crisp geometric clarity for dense Bahasa Indonesia civic & GIS labels.
- **Spatial & Financial Tabular Data:** `IBM Plex Mono` (`font-variant-numeric: tabular-nums`), strictly for coordinates, elevation, distance, and Rupiah tax calculations, never decorative display headings.

## Layout, Rhythm & Responsiveness

- **Map-First Viewport:** Full-screen `100vw x 100dvh` map canvas with zero horizontal overflow and bottom-right stacked controls (zoom/compass -> metric scale -> attribution flush at the bottom-right corner).
- **Desktop & Tablet (>= 768px):** Full-bleed map with a slim fixed left navigation rail (`#desktop-sidebar-rail`, `72px` wide) holding the `CekLahan` mark, `Lokasi`, and `Layer` at the top, and `GitHub` link (displaying a compact live star badge from `/api/github-stars` once the public repo is reachable) plus `Setelan` (6-lobe rounded gear icon) directly below it at the bottom. Active rail buttons use a soft rounded background tint (`var(--brand-soft)`) without any left vertical stripe. Clicking `Lokasi`, `Layer`, or `Setelan` toggles the compact floating modular card stack (`#desktop-floating-cards`, `8px` from the rail, `308px/336px/376px` across `md/lg/xl`, visually hidden scrollbar). Outer `.hud-card` panels use crisp `8px` radius and `10px` padding (`p-2.5`); inner `.hud-tile` panels use concentric `6px` radius and `8px` padding (`p-2`) with tight `6px-8px` gaps. Desktop `Layer` omits duplicate basemap buttons because the unified symmetrical `BasemapThumbnailSwitcher` (`58px` wide, `8px`/`6px` corners) at `top-3 right-3` controls Terang, Satelit, and Gelap (with theme auto-sync). The `DesktopTopCommandBar` stays centered over the map canvas (`0px` shift when cards toggle).
- **Mobile (< 768px):** Compact top search bar + single-row action strip (`Layer & Peta`, theme toggle) with `>= 44x44px` tap targets; inspection panel renders as a collapsible bottom sheet (`Perkecil` / `Perluas`) with safe-area clearance below the header.

## Motion & Elevation Decisions

- **Elevation:** Only floating map overlays (command bar, floating card stack, bottom sheet, MapLibre controls & popups) carry a tight grounded shadow (`0 4px 14px rgba(15, 23, 28, 0.12)` light / `0 4px 12px rgba(0, 0, 0, 0.28)` dark) so shadows fade cleanly inside card container padding without edge clipping. Inner tiles stay flat with crisp 1px borders.
- **Glassmorphism:** Not used; floating surfaces remain opaque so text maintains strict WCAG AA/AAA contrast over satellite imagery and dark/light vector maps.
- **Motion (Dial 1):** Hover/focus states, 150ms pill toggle switch glides, custom `.ceklahan-range` thumb scale feedback, and 150ms bottom-sheet transitions. No ambient pulsing dots or bounce loops.
- **Copy Discipline:** Bahasa Indonesia natural, direct, honest about upstream data limits, zero em dashes, zero decorative emoji, zero marketing buzzwords.
