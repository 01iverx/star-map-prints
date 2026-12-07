# Star Map Prints

<p align="center"><em>✦ Made for 云逸 ✦</em></p>

English | [中文](README_cn.md)

Design a fine-art poster of the real night sky above any place, at any moment.
Live site: <https://01iverx.github.io/star-map-prints/>

## What it does

- **Real sky.** 5,000+ catalogued stars (to magnitude 6) are precessed to the chosen date and converted to the local horizon with [Astronomy Engine](https://github.com/cosinekitty/astronomy). The Sun, Moon (with its true phase and lit side) and the five naked-eye planets come from the same ephemeris. Only what is above the horizon is drawn.
- **Local time done right.** The time is read as wall-clock time at the birthplace. The IANA time zone is looked up from the coordinates, and DST gaps and overlaps are handled.
- **Three layouts.** Classic (a pure circle), Atlas (compass ring, legend, Moon phase, star sign) and Heritage (graduated rings, 16-wind compass, double frame).
- **Five palettes, two typefaces, layer toggles**, English or Chinese poster text.
- **Output profiles** tune the same design for how it will be reproduced:

| Profile | For | What changes |
|---|---|---|
| Screen | phones, monitors | exact colours, 2400 px PNG or SVG |
| Photo print | photo labs, photo paper | 300 dpi JPEG/PNG, lifted blacks, thicker hairlines |
| Print shop | offset / large-format | PDF with 3 mm bleed and crop marks, halftone-safe line weights and opacities |
| Home printer | office / inkjet | white paper with dark ink, no page-wide ink flood |

Exports embed subset web fonts, so SVG, PNG, JPEG and PDF look the same as the preview. PDFs are rendered in strips so large sheets keep 300 dpi.

## View

The chart is a zenith-centred azimuthal equidistant projection: the whole dome above the horizon, as seen lying on your back with your head to the north. East is therefore on the left.

## Develop

```bash
npm install
npm run dev       # http://127.0.0.1:5173/star-map-prints/
npm test          # time-zone, astronomy and formatting tests
npm run build     # type-check + production build into dist/
npm run catalog   # rebuild src/data/sky.json from d3-celestial (network)
```

## Deploy

`.github/workflows/deploy.yml` tests, builds and publishes `dist/` to GitHub Pages on every push to `main`. Pull requests are built and tested only.
In the repository settings, set **Pages → Source** to **GitHub Actions** once.

## Credits

- Star, constellation and Milky Way data: [d3-celestial](https://github.com/ofrohn/d3-celestial) by Olaf Frohn (BSD-3-Clause); stars from the HYG database.
- Ephemeris: [Astronomy Engine](https://github.com/cosinekitty/astronomy) (MIT).
- Place search: [Open-Meteo geocoding](https://open-meteo.com/en/docs/geocoding-api) (GeoNames, CC BY 4.0), with [OpenStreetMap Nominatim](https://nominatim.org/) © OpenStreetMap contributors as fallback.
- Time zones: [@photostructure/tz-lookup](https://github.com/photostructure/tz-lookup).
- Fonts: Cormorant Garamond, Jost, Noto Serif SC, Noto Sans SC (SIL Open Font License) via Google Fonts.
- Seal script: [崇羲篆體 (Chongxi Seal)](https://xiaoxue.iis.sinica.edu.tw/chongxi/) © Academia Sinica, [CC BY-ND 3.0 TW](https://creativecommons.org/licenses/by-nd/3.0/tw/). Shipped unmodified in `public/fonts/`; see `public/fonts/LICENSE-chongxi_seal.txt`.

MIT © 01iverx
