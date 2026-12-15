# mosharof24.github.io

Static personal website. Plain HTML, CSS and JavaScript, with no frameworks, dependencies or build step.

## Files

```
index.html                  page markup and content
assets/css/style.css        styles, dark and light themes, responsive layout
assets/js/main.js           interactions, animations and canvas demos
assets/img/promise-net.png  PROMISE-Net architecture figure
assets/img/seg/             ISIC-2017 and Kvasir-SEG samples: input, mask, overlay (480x360)
assets/img/favicon.svg      site icon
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
