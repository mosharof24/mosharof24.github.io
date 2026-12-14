(() => {
  "use strict";
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const cssVar = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

  /* ---------------- Theme ---------------- */
  const root = document.documentElement;
  const saved = localStorage.getItem("theme");
  root.dataset.theme = saved || (window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
  const themeListeners = [];
  $("#themeToggle").addEventListener("click", () => {
    root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
    localStorage.setItem("theme", root.dataset.theme);
    themeListeners.forEach((fn) => fn());
  });

  /* ---------------- Mobile menu ---------------- */
  const menuBtn = $("#menuBtn"), navLinks = $("#navLinks");
  menuBtn.addEventListener("click", () => {
    const open = navLinks.classList.toggle("open");
    menuBtn.setAttribute("aria-expanded", String(open));
  });
  $$("#navLinks a").forEach((a) => a.addEventListener("click", () => navLinks.classList.remove("open")));

  /* ---------------- Active nav link ---------------- */
  const linkFor = new Map($$("#navLinks a").map((a) => [a.getAttribute("href").slice(1), a]));
  const navObs = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) {
        linkFor.forEach((a) => a.classList.remove("active"));
        const a = linkFor.get(e.target.id);
        if (a) a.classList.add("active");
      }
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  linkFor.forEach((_, id) => { const el = document.getElementById(id); if (el) navObs.observe(el); });

  /* ---------------- Reveal on scroll ---------------- */
  const revObs = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); revObs.unobserve(e.target); } });
  }, { threshold: 0.12 });
  $$(".reveal").forEach((el, i) => { el.style.transitionDelay = `${(i % 3) * 80}ms`; revObs.observe(el); });

  /* ---------------- Counters ---------------- */
  const countObs = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const el = e.target, target = parseFloat(el.dataset.count), dec = +(el.dataset.dec || 0), suf = el.dataset.suffix || "";
      const t0 = performance.now(), dur = reduceMotion ? 0 : 1400;
      const step = (now) => {
        const p = dur ? Math.min(1, (now - t0) / dur) : 1;
        el.textContent = (target * (1 - Math.pow(1 - p, 3))).toFixed(dec) + suf;
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
      countObs.unobserve(el);
    });
  }, { threshold: 0.6 });
  $$("[data-count]").forEach((el) => countObs.observe(el));

  /* ---------------- Toast & BibTeX ---------------- */
  const toast = $("#toast");
  const showToast = (msg) => { toast.textContent = msg; toast.classList.add("show"); setTimeout(() => toast.classList.remove("show"), 2200); };
  const bib = `@article{hossain2026promisenet,
  title   = {PROMISE-Net: Prompt-Conditioned Channel Attention for Hierarchical Feature Modulation toward Anatomy-Agnostic Segmentation},
  author  = {Hossain, Mosharof and Islam, Md Rabiul and Halder, Limon and Serpedin, Erchin and Hasan, Md Kamrul},
  journal = {arXiv preprint arXiv:2608.20229},
  year    = {2026}
}`;
  $("#bibBtn").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(bib); showToast("BibTeX copied to clipboard"); }
    catch { showToast("Copy failed. Select the text manually."); }
  });

  /* ---------------- Architecture zoom ---------------- */
  const arch = $(".arch");
  arch.addEventListener("click", () => { arch.classList.toggle("zoom"); document.body.style.overflow = arch.classList.contains("zoom") ? "hidden" : ""; });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && arch.classList.contains("zoom")) arch.click(); });

  $("#year").textContent = new Date().getFullYear();

  /* ---------------- Visibility helper ---------------- */
  const whenVisible = (el, onChange) => new IntersectionObserver((es) => es.forEach((e) => onChange(e.isIntersecting))).observe(el);

  /* =========================================================
     Hero: drifting neural-network graph
     ========================================================= */
  (function hero() {
    const canvas = $("#heroCanvas"), ctx = canvas.getContext("2d");
    let w, h, dpr, nodes = [], color = cssVar("--accent"), visible = true, raf;
    const mouse = { x: -999, y: -999 };
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.min(90, Math.floor((w * h) / 14000));
      nodes = Array.from({ length: n }, () => ({
        x: Math.random() * w, y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.35, vy: (Math.random() - 0.5) * 0.35, r: 1 + Math.random() * 1.8,
      }));
    };
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      for (const p of nodes) {
        if (!reduceMotion) {
          p.x += p.vx; p.y += p.vy;
          if (p.x < 0 || p.x > w) p.vx *= -1;
          if (p.y < 0 || p.y > h) p.vy *= -1;
          const dx = mouse.x - p.x, dy = mouse.y - p.y, d = Math.hypot(dx, dy);
          if (d < 160) { p.x -= dx * 0.004; p.y -= dy * 0.004; }
        }
      }
      ctx.strokeStyle = color; ctx.fillStyle = color;
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j], d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < 130) { ctx.globalAlpha = (1 - d / 130) * 0.45; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
        }
        ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (!reduceMotion && visible) raf = requestAnimationFrame(draw);
    };
    window.addEventListener("resize", () => { resize(); if (reduceMotion) draw(); });
    canvas.parentElement.addEventListener("pointermove", (e) => { const r = canvas.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; });
    canvas.parentElement.addEventListener("pointerleave", () => { mouse.x = mouse.y = -999; });
    themeListeners.push(() => { color = cssVar("--accent"); if (reduceMotion) draw(); });
    whenVisible(canvas, (v) => { visible = v; cancelAnimationFrame(raf); if (v) draw(); });
    resize(); draw();
  })();

  /* =========================================================
     PROMISE-Net toy demo: box prompt -> segmentation
     ========================================================= */
  (function segDemo() {
    const canvas = $("#segCanvas"), ctx = canvas.getContext("2d");
    const W = canvas.width, H = canvas.height;

    // seeded random + value noise
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const makeNoise = (cell) => {
      const gw = Math.ceil(W / cell) + 2, gh = Math.ceil(H / cell) + 2, g = Array.from({ length: gw * gh }, rand);
      const sm = (t) => t * t * (3 - 2 * t);
      return (x, y) => {
        const gx = x / cell, gy = y / cell, x0 = gx | 0, y0 = gy | 0, fx = sm(gx - x0), fy = sm(gy - y0);
        const v = (i, j) => g[(y0 + j) * gw + (x0 + i)];
        return (v(0, 0) * (1 - fx) + v(1, 0) * fx) * (1 - fy) + (v(0, 1) * (1 - fx) + v(1, 1) * fx) * fy;
      };
    };
    const nLow = makeNoise(60), nMid = makeNoise(14), nHi = makeNoise(4);
    const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const lesions = [
      { cx: 215, cy: 180, R: 82, k: [0.14, 3, 1.1, 0.08, 5, 0.3], core: 0.9 },
      { cx: 400, cy: 72, R: 24, k: [0.08, 4, 0.2, 0.05, 6, 0.9], core: 0.8 },
      { cx: 405, cy: 270, R: 15, k: [0.1, 3, 2.0, 0.04, 5, 0.5], core: 0.6 },
    ];
    const lesionAmt = (x, y) => {
      let best = 0;
      for (const L of lesions) {
        const dx = x - L.cx, dy = y - L.cy, th = Math.atan2(dy, dx), d = Math.hypot(dx, dy);
        const r = L.R * (1 + L.k[0] * Math.sin(L.k[1] * th + L.k[2]) + L.k[3] * Math.sin(L.k[4] * th + L.k[5]) + 0.08 * (nMid(x, y) - 0.5));
        best = Math.max(best, (1 - smooth(r * 0.82, r * 1.05, d)) * (0.7 + 0.3 * (1 - d / r) * L.core));
      }
      return Math.min(1, best);
    };

    // render base image + darkness map
    const base = ctx.createImageData(W, H), dark = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, lo = nLow(x, y), hi = nHi(x, y), m = nMid(x, y);
      const vig = 1 - 0.35 * Math.pow(Math.hypot(x - W / 2, y - H / 2) / (W * 0.62), 2);
      let r = (196 + 26 * lo + 10 * hi) * vig, g = (140 + 22 * lo + 8 * hi) * vig, b = (116 + 18 * lo + 8 * hi) * vig;
      const a = lesionAmt(x, y);
      if (a > 0) {
        const tex = 0.75 + 0.35 * m + 0.15 * hi;
        const lr = 92 * tex, lg = 52 * tex, lb = 40 * tex;
        r = r * (1 - a) + lr * a; g = g * (1 - a) + lg * a; b = b * (1 - a) + lb * a;
      }
      const p = i * 4;
      base.data[p] = r; base.data[p + 1] = g; base.data[p + 2] = b; base.data[p + 3] = 255;
      dark[i] = 1 - (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    }

    const overlay = document.createElement("canvas"); overlay.width = W; overlay.height = H;
    const octx = overlay.getContext("2d");
    let box = null, drag = null, reveal = 0, segmented = false, animRaf, userTouched = false;

    const segment = (bx) => {
      const x0 = Math.max(0, Math.round(Math.min(bx.x0, bx.x1))), x1 = Math.min(W - 1, Math.round(Math.max(bx.x0, bx.x1)));
      const y0 = Math.max(0, Math.round(Math.min(bx.y0, bx.y1))), y1 = Math.min(H - 1, Math.round(Math.max(bx.y0, bx.y1)));
      // Otsu threshold inside the box
      const bins = new Array(64).fill(0); let n = 0;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { bins[Math.min(63, (dark[y * W + x] * 64) | 0)]++; n++; }
      let sum = 0; bins.forEach((c, i) => (sum += i * c));
      let sB = 0, wB = 0, best = 0, thr = 32;
      for (let i = 0; i < 64; i++) {
        wB += bins[i]; if (!wB) continue; const wF = n - wB; if (!wF) break;
        sB += i * bins[i]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) ** 2;
        if (v > best) { best = v; thr = i; }
      }
      const t = (thr + 1) / 64;
      // largest connected component above threshold
      const mask = new Uint8Array(W * H), lab = new Int32Array(W * H);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (dark[y * W + x] > t) mask[y * W + x] = 1;
      let label = 0, bestL = 0, bestN = 0; const stack = [];
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const s = y * W + x; if (!mask[s] || lab[s]) continue;
        label++; let cnt = 0; stack.push(s); lab[s] = label;
        while (stack.length) {
          const q = stack.pop(), qx = q % W, qy = (q / W) | 0; cnt++;
          for (const [nx, ny] of [[qx + 1, qy], [qx - 1, qy], [qx, qy + 1], [qx, qy - 1]]) {
            if (nx < x0 || nx > x1 || ny < y0 || ny > y1) continue;
            const nq = ny * W + nx; if (mask[nq] && !lab[nq]) { lab[nq] = label; stack.push(nq); }
          }
        }
        if (cnt > bestN) { bestN = cnt; bestL = label; }
      }
      const accent = cssVar("--accent") || "#2dd4bf";
      const [ar, ag, ab] = hexToRgb(accent);
      const img = octx.createImageData(W, H);
      const inM = (x, y) => x >= 0 && y >= 0 && x < W && y < H && lab[y * W + x] === bestL;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        if (!inM(x, y)) continue;
        const p = (y * W + x) * 4, edge = !inM(x + 1, y) || !inM(x - 1, y) || !inM(x, y + 1) || !inM(x, y - 1);
        if (edge) { img.data[p] = 255; img.data[p + 1] = 255; img.data[p + 2] = 255; img.data[p + 3] = 255; }
        else { img.data[p] = ar; img.data[p + 1] = ag; img.data[p + 2] = ab; img.data[p + 3] = 120; }
      }
      octx.putImageData(img, 0, 0);
      return bestN;
    };

    const drawBox = (b, label) => {
      const x = Math.min(b.x0, b.x1), y = Math.min(b.y0, b.y1), w = Math.abs(b.x1 - b.x0), h = Math.abs(b.y1 - b.y0);
      ctx.save();
      ctx.strokeStyle = "#fde68a"; ctx.lineWidth = 2; ctx.setLineDash([7, 5]); ctx.strokeRect(x, y, w, h);
      ctx.setLineDash([]); ctx.fillStyle = "#fde68a";
      for (const [cx, cy] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) ctx.fillRect(cx - 3.5, cy - 3.5, 7, 7);
      if (label && w > 60) { ctx.font = "600 12px JetBrains Mono, monospace"; ctx.fillStyle = "rgba(0,0,0,.55)"; ctx.fillRect(x, y - 20, 92, 18); ctx.fillStyle = "#fde68a"; ctx.fillText("box prompt", x + 6, y - 7); }
      ctx.restore();
    };

    const render = () => {
      ctx.putImageData(base, 0, 0);
      if (segmented && box) {
        const cx = (box.x0 + box.x1) / 2, cy = (box.y0 + box.y1) / 2;
        ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, reveal * 1.0 * Math.hypot(W, H) * 0.5, 0, Math.PI * 2); ctx.clip();
        ctx.drawImage(overlay, 0, 0); ctx.restore();
      }
      if (box) drawBox(box, true);
      if (!box && !drag) {
        ctx.font = "600 15px Inter, sans-serif"; ctx.fillStyle = "rgba(255,255,255,.92)"; ctx.textAlign = "center";
        ctx.fillText("Drag a box around a lesion", W / 2, H - 18); ctx.textAlign = "start";
      }
    };

    const runSegmentation = () => {
      segment(box); segmented = true; reveal = 0;
      cancelAnimationFrame(animRaf);
      const t0 = performance.now();
      const step = (now) => { reveal = reduceMotion ? 1 : Math.min(1, (now - t0) / 750); render(); if (reveal < 1) animRaf = requestAnimationFrame(step); };
      animRaf = requestAnimationFrame(step);
    };

    const toCanvas = (e) => { const r = canvas.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }; };
    canvas.addEventListener("pointerdown", (e) => {
      userTouched = true; cancelAnimationFrame(animRaf);
      const p = toCanvas(e); drag = true; segmented = false; box = { x0: p.x, y0: p.y, x1: p.x, y1: p.y };
      try { canvas.setPointerCapture(e.pointerId); } catch { /* not a real pointer */ }
      render();
    });
    canvas.addEventListener("pointermove", (e) => { if (!drag) return; const p = toCanvas(e); box.x1 = p.x; box.y1 = p.y; render(); });
    const end = () => {
      if (!drag) return; drag = false;
      if (Math.abs(box.x1 - box.x0) < 12 || Math.abs(box.y1 - box.y0) < 12) { box = null; render(); return; }
      runSegmentation();
    };
    canvas.addEventListener("pointerup", end); canvas.addEventListener("pointercancel", end);
    $("#segReset").addEventListener("click", () => { userTouched = true; cancelAnimationFrame(animRaf); box = null; segmented = false; render(); });
    themeListeners.push(() => { if (segmented && box) { segment(box); render(); } });

    // auto-demo the first time it scrolls into view
    let demoed = false;
    whenVisible(canvas, (v) => {
      if (!v || demoed || userTouched) return; demoed = true;
      const target = { x0: 118, y0: 84, x1: 318, y1: 272 }, t0 = performance.now() + 500;
      const step = (now) => {
        if (userTouched) return;
        const p = Math.max(0, Math.min(1, (now - t0) / 1100)), e = 1 - Math.pow(1 - p, 3);
        if (now >= t0) { box = { x0: target.x0, y0: target.y0, x1: target.x0 + (target.x1 - target.x0) * e, y1: target.y0 + (target.y1 - target.y0) * e }; render(); }
        if (p < 1) animRaf = requestAnimationFrame(step); else runSegmentation();
      };
      animRaf = requestAnimationFrame(step);
    });
    render();
  })();

  function hexToRgb(c) {
    c = c.replace("#", "");
    if (c.length === 3) c = c.split("").map((x) => x + x).join("");
    const n = parseInt(c, 16);
    return isNaN(n) ? [45, 212, 191] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  /* =========================================================
     Bangla forced-alignment TextGrid animation
     ========================================================= */
  (function aligner() {
    const T = 2.6;
    const words = [
      ["", 0, 0.15], ["আমি", 0.15, 0.55], ["বাংলায়", 0.55, 1.25], ["", 1.25, 1.4], ["কথা", 1.4, 1.85], ["বলি", 1.85, 2.4], ["", 2.4, 2.6],
    ];
    const phones = [
      ["sil", 0, 0.15], ["a", 0.15, 0.28], ["m", 0.28, 0.4], ["i", 0.4, 0.55],
      ["b", 0.55, 0.63], ["a", 0.63, 0.76], ["ŋ", 0.76, 0.88], ["l", 0.88, 0.98], ["a", 0.98, 1.12], ["j", 1.12, 1.25],
      ["sil", 1.25, 1.4], ["k", 1.4, 1.5], ["ɔ", 1.5, 1.62], ["t̪ʰ", 1.62, 1.72], ["a", 1.72, 1.85],
      ["b", 1.85, 1.95], ["ɔ", 1.95, 2.1], ["l", 2.1, 2.22], ["i", 2.22, 2.4], ["sil", 2.4, 2.6],
    ];
    const build = (tier, list, silLabel) => list.map(([lab, s, e]) => {
      const d = document.createElement("div");
      d.className = "seg" + (!lab || lab === "sil" ? " sil" : "");
      d.style.left = (s / T) * 100 + "%"; d.style.width = ((e - s) / T) * 100 + "%";
      d.textContent = lab || silLabel; tier.appendChild(d);
      return { el: d, s, e };
    });
    const wSegs = build($("#wordTier"), words, "·"), pSegs = build($("#phoneTier"), phones, "sil");

    const canvas = $("#waveCanvas"), ctx = canvas.getContext("2d"), playhead = $("#playhead");
    const vowels = new Set(["a", "i", "ɔ"]), stops = new Set(["b", "k", "t̪ʰ"]);
    let cols = [], cw, ch, dpr;
    const ampAt = (t) => {
      const ph = phones.find(([, s, e]) => t >= s && t < e) || phones[phones.length - 1];
      const [lab, s, e] = ph, u = (t - s) / (e - s);
      if (lab === "sil") return 0.03;
      if (vowels.has(lab)) return 0.88 * Math.pow(Math.sin(Math.PI * u), 0.6);
      if (stops.has(lab)) return u < 0.25 ? 0.65 * (1 - u / 0.25) + 0.1 : 0.12;
      return 0.42 * Math.pow(Math.sin(Math.PI * u), 0.5) + 0.06;
    };
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cw = canvas.clientWidth; ch = canvas.clientHeight;
      canvas.width = cw * dpr; canvas.height = ch * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      let s = 3;
      const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      cols = [];
      for (let x = 0; x < cw; x += 3) cols.push(ampAt((x / cw) * T) * (0.55 + 0.45 * r()));
    };
    const drawWave = (frac) => {
      ctx.clearRect(0, 0, cw, ch);
      const played = cssVar("--accent-2"), rest = cssVar("--muted"), mid = ch / 2;
      // phone boundaries
      ctx.strokeStyle = rest; ctx.globalAlpha = 0.18; ctx.lineWidth = 1;
      for (const [, s] of phones) { const x = (s / T) * cw; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, ch); ctx.stroke(); }
      ctx.globalAlpha = 1;
      cols.forEach((a, i) => {
        const x = i * 3, h = Math.max(1, a * (ch / 2 - 6));
        ctx.fillStyle = x / cw <= frac ? played : rest;
        ctx.globalAlpha = x / cw <= frac ? 1 : 0.45;
        ctx.fillRect(x, mid - h, 2, h * 2);
      });
      ctx.globalAlpha = 1;
    };
    const setFrac = (frac) => {
      const t = frac * T;
      playhead.style.left = frac * 100 + "%";
      for (const s of wSegs) s.el.classList.toggle("on", t >= s.s && t < s.e && !s.el.classList.contains("sil"));
      for (const s of pSegs) s.el.classList.toggle("on", t >= s.s && t < s.e && !s.el.classList.contains("sil"));
      drawWave(frac);
    };

    let playing = !reduceMotion, visible = false, raf, t0 = null, frac = 0;
    const cycle = 4.4, hold = 0.9;
    const loop = (now) => {
      if (t0 === null) t0 = now - frac * cycle * 1000;
      const el = ((now - t0) / 1000) % (cycle + hold);
      frac = Math.min(1, el / cycle);
      setFrac(frac);
      if (playing && visible) raf = requestAnimationFrame(loop);
    };
    const start = () => { cancelAnimationFrame(raf); t0 = null; if (playing && visible) raf = requestAnimationFrame(loop); };
    const btn = $("#alignToggle");
    btn.textContent = playing ? "Pause" : "Play";
    btn.addEventListener("click", () => { playing = !playing; btn.textContent = playing ? "Pause" : "Play"; start(); });
    window.addEventListener("resize", () => { resize(); setFrac(frac); });
    themeListeners.push(() => setFrac(frac));
    whenVisible(canvas, (v) => { visible = v; start(); });
    resize(); setFrac(reduceMotion ? 0.45 : 0);
  })();
})();
