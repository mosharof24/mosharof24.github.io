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
     PROMISE-Net example: play the box -> model -> mask loop when visible
     ========================================================= */
  (function segFlow() {
    const flow = $("#segflow");
    if (!flow || reduceMotion) return;
    whenVisible(flow, (v) => flow.classList.toggle("play", v));
  })();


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
