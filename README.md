# Mosharof Hossain · Personal website

A static one-page site (HTML, CSS, JavaScript) with no build step. It works as-is on GitHub Pages.

```
index.html              page content
assets/css/style.css    styles (dark and light theme)
assets/js/main.js       animations and interactive demos
assets/img/             architecture figure, favicon (add profile.jpg here)
.nojekyll               tells GitHub Pages to serve files as-is
```

## Publish on GitHub Pages

1. Create a public repository named **`mosharof24.github.io`** on GitHub (it must match your username exactly).
2. In this folder, run:

   ```bash
   git init
   git add .
   git commit -m "Personal website"
   git branch -M main
   git remote add origin https://github.com/mosharof24/mosharof24.github.io.git
   git push -u origin main
   ```

3. On GitHub, open **Settings → Pages**. Under *Build and deployment*, choose **Deploy from a branch**, branch `main`, folder `/ (root)`, and save.
4. After a minute or two the site is live at **https://mosharof24.github.io**.

If you use a different repository name (for example `website`), the site is served at `https://mosharof24.github.io/website/`. All paths are relative, so this also works.

## Preview locally

Open `index.html` in a browser, or run a small server:

```bash
python -m http.server 8000   # then visit http://localhost:8000
```

## Common edits

- **Add your photo:** save it as `assets/img/profile.jpg` (square, about 600×600). In `index.html`, replace
  `<div class="avatar avatar-initials" ...>MH</div>` with
  `<img class="avatar" src="assets/img/profile.jpg" alt="Mosharof Hossain">`.
- **Add a CV download:** put a PDF in `assets/` and add a button in the hero, for example
  `<a class="btn ghost" href="assets/CV_Mosharof_Hossain.pdf">Download CV</a>`.
  Remove your phone number from the public copy.
- **Add a GIF or video of your work:** put the file in `assets/img/` and add
  `<img src="assets/img/demo.gif" alt="...">` or `<video src="assets/img/demo.mp4" autoplay muted loop playsinline></video>` inside any project card.
- **Update the paper status:** search `index.html` for "Under review" once PROMISE-Net is accepted.

## Notes

- The segmentation demo is a toy: a threshold inside the drawn box, computed in the browser. It is labeled as an illustration, not the trained network.
- The aligner waveform is synthetic. The word and phone tiers show the TextGrid format the real model writes.
- The PROMISE-Net figure comes from the [PROMISENet repository](https://github.com/kamruleee51/PROMISENet) (MIT license).
