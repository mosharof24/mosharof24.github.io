# mosharof24.github.io

Static personal website. Plain HTML, CSS and JavaScript, with no frameworks or build step. The only precomputed asset is the hero's DINOv2 patch data, made once by a Python script.

## Files

```
index.html                  page markup and content
assets/css/style.css        styles, dark and light themes, responsive layout
assets/js/main.js           interactions, animations and canvas demos
assets/js/patch-field.js    WebGL2 hero portrait: Pixels / Features views
assets/data/patch-field.json  DINOv2 patch positions in 3D (24x24 grid)
assets/img/portrait.jpg     hero portrait, 1024x1024
assets/img/promise-net.png  PROMISE-Net architecture figure
assets/img/seg/             ISIC-2017 and Kvasir-SEG samples: input, mask, overlay (480x360)
assets/img/favicon.svg      site icon
tools/build_patch_field.py  builds portrait.jpg and patch-field.json from a photo
.nojekyll                   serve files as-is on GitHub Pages
```

## index.html

Single page with these sections: hero, about, interests, featured work (PROMISE-Net, Bangla forced aligner), projects, timeline, skills, contact. An inline script in `<head>` applies the saved or system theme before first paint. Fonts are loaded from Google Fonts: Inter, Space Grotesk, Noto Sans Bengali and JetBrains Mono.

## assets/css/style.css

- Theme colors are CSS custom properties on `:root`, overridden by `[data-theme="light"]`.
- Layout uses CSS Grid, with breakpoints at 960px and 760px.
- `.reveal` elements fade in when `main.js` adds the `.in` class.
- Project card artwork is CSS-only animation using keyframes and `offset-path`.
- `prefers-reduced-motion` turns off all animation.

## assets/js/main.js

Wrapped in one IIFE:

| Part | What it does |
|---|---|
| Theme | Toggles `data-theme` on `<html>` and stores the choice in `localStorage` |
| Navigation | Mobile menu toggle; marks the active section link with `IntersectionObserver` |
| Reveal and counters | Fades sections in on scroll; counts up the `[data-count]` stats |
| BibTeX | Copies the citation to the clipboard |
| Figure zoom | Click the architecture figure to view it full screen; press Esc to close |
| `hero()` | Canvas particle network that reacts to the pointer |
| `segFlow()` | Adds the `play` class to the PROMISE-Net example while it is on screen. CSS then loops the sequence: the box prompt draws, the model chip pulses, the mask and the overlay fade in. |
| `aligner()` | Synthetic waveform with word and IPA phone tiers, in TextGrid style, for a Bangla sentence. A playhead highlights the active segments. |

Canvas animations pause when they are off screen.

## assets/js/patch-field.js

Draws the portrait as a 24x24 grid of image patches in one instanced WebGL2 draw call (no libraries).

- **Pixels:** the patches form the photo. Near the edges they break off into loose, slightly rotated pieces that float in place (ragged boundary from a per-patch random threshold), and patches near the mouse lift.
- **Features:** each patch flies, with a staggered start, to its position in `patch-field.json`. The cloud rotates on its own and can be dragged.
- Patches rise toward the camera while keeping their screen position, so the photo never opens seams.
- If WebGL2 or the data fails to load, the plain `<img>` stays visible.

## tools/build_patch_field.py

```
uv venv .venv --python 3.12
uv pip install --python .venv torch --index-url https://download.pytorch.org/whl/cpu
uv pip install --python .venv transformers scikit-learn pillow
.venv/Scripts/python tools/build_patch_field.py PHOTO.jpg
```

1. Crops the photo to a square and writes `assets/img/portrait.jpg`.
2. Runs `facebook/dinov2-small` at 672x672 (48x48 patch tokens) and average-pools the tokens to 24x24.
3. L2-normalises the features, reduces them to 50 dimensions with PCA, then to 3D with t-SNE (perplexity 30).
4. Centres and scales the points, then writes `assets/data/patch-field.json` in row-major order.
