# Supplied tethr wordmark

30 November 2026. Ryan supplied the exact lowercase wordmark and asked to reuse it. No glyphs were redrawn, generated or substituted with a font. The separate box-bot favicon is documented in `tethr-mark.md`.

## Original

`source/tethr-logoblack-08.png` is an unchanged copy of the explicitly supplied `tethrLink/static/images/tethr-logoblack-08.png` export.

- Dimensions: 8001×4501, RGBA.
- SHA256: `35e20225f8d2793544e782dfd5a2d0cf282239e5bc7ad58a675f5cf88a0c4347`.
- Visible ink bounds: x341–7724, y1150–3350. Corners and sampled outer gaps have alpha 0.

The original remains outside `public/` because its decoded pixel buffer is approximately 144MB.

## Web export

`public/brand/tethr-wordmark.png` is a deterministic crop/resize of the supplied image, with transparency retained and lossless PNG encoding. Its letterforms and aspect are preserved; only blank export padding and resolution change.

- Crop: left291, top1100, width7484, height2301 — 50px of source padding around the ink.
- Resize: width1600, proportional height492, Lanczos3.
- Output: RGBA PNG, 48,224 bytes.
- SHA256: `3957a7663c55a857477205af1c2263cad10884623469269ceb611edac52be823`.

Reproduce from the repository root using the existing Sharp dependency:

```js
import sharp from 'sharp';
await sharp('art/source/tethr-logoblack-08.png')
  .extract({ left: 291, top: 1100, width: 7484, height: 2301 })
  .resize({ width: 1600, kernel: 'lanczos3' })
  .png({ compressionLevel: 9, palette: false })
  .toFile('public/brand/tethr-wordmark.png');
```

The opening displays the native dark artwork. Header/footer use the same file with CSS `brightness(0) invert(1)` for a white mark on the dark site. Ryan subsequently supplied his original HUDL box-bot mark for the tethr favicon; `tethr-mark.md` records that separate asset handoff. Base path, deployment/project identifiers, storage/cookie keys, private HQ branding and historical art provenance are unchanged.
