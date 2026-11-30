# Supplied box-bot mark

30 November 2026. Ryan supplied his original HUDL box-bot for the tethr agency mark and favicon. These assets preserve the existing artwork; no redraw, tracing or generation occurred. The header/footer continue to use only the supplied wordmark.

## Sources and shape

Original exports: `HUDL/brand/dark/HUDL_logo_icon_dark.png` and `HUDL/brand/white/HUDL_logo_icon_white.png`. Each is 4267×4268 RGBA. The shared visible crop is left1032, top1027, width2269, height2496. The mark comprises three separate planes and two transparent eye holes. At the source alpha threshold, each eye has 313×313 bounds.

The two original exports have slightly different antialiasing; they are not byte-identical alpha masks. All binary-mask differences are within one source pixel. The dark mark keeps its original #1c1c3a; the white mark keeps its original white. The old baked lime favicon was used only as a reference.

Source hashes, output hashes and crop dimensions are in `tethr-mark-manifest.json`. The complete source pixel audit and reproducible `build-icons.mjs` remain in the shared `tethr-brand-art` art workspace.

## Installed assets

- `app/icon.svg`: self-contained adaptive favicon. Dark original on white for light browser themes; white original on charcoal for dark themes. Its images are embedded PNGs, not a vector trace, and it has no external dependencies.
- `app/favicon.ico`: white-on-charcoal 16/32/48px fallback. Embedded PNG entries are explicitly RGBA for Next/Turbopack compatibility; decoded RGBA buffers were verified identical to the supplied package before and after this format normalization.
- `app/apple-icon.png`: 180px white-on-charcoal touch icon.
- `public/brand/tethr-mark-dark.png` and `tethr-mark-white.png`: transparent 1024px shared marks, with a proportional 896px contain area and 64px outer padding.

Next.js file-based metadata emits the adaptive SVG and Apple icon links with the existing `/pangea-agents` base path. This framework build routes the ICO correctly but omits its head link under the base path, so one separate `shortcut icon` head link exposes `/pangea-agents/favicon.ico` as the fallback. An `icons.shortcut` metadata override was checked and rejected because it suppressed the file-based SVG/Apple links. Those links remain automatic and are not manually duplicated. The final package was visually inspected at actual 16/32/48px sizes before handoff; both eye holes and plane divisions remained legible.

The shared icon builder was subsequently updated to emit RGBA ICO entries too. Its compression-level-9 container is 4,218 bytes (SHA256 `874944c17bf50c5b4958ec1484ef2769df17ab905eef5c9b89c1bf237213ed0e`). This site retains the tested 4,343-byte container recorded in its manifest; the decoded RGBA pixels of every 16/32/48px entry match the shared export exactly.
