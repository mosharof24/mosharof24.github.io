/*
 * Patch field: the hero portrait drawn as a grid of image patches.
 * "Pixels" shows the photo; "Features" sends every patch to its place in
 * DINOv2 feature space (projected to 3D with t-SNE by tools/build_patch_field.py).
 *
 * WebGL2, one instanced draw call, no dependencies. If WebGL2 or the data is
 * unavailable, the plain <img> underneath stays visible.
 */
(() => {
  "use strict";

  const figure = document.querySelector("[data-patch-field]");
  if (!figure) return;
  const stage = figure.querySelector(".field-stage");
  const canvas = stage.querySelector("canvas");
  const caption = figure.querySelector("[data-field-caption]");
  const buttons = Array.from(figure.querySelectorAll("button[data-view]"));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const CAM = 4.0;            // camera distance; at z = 0 the [-1, 1] plane fills the canvas
  const FLIGHT = 2.2;         // seconds for photo <-> feature space
  const CLOUD = 1.05;         // feature cloud scale
  const PHOTO = 0.8;          // photo size in its view, leaving room for the broken edge
  const CAPTIONS = {
    pixels: "Hover to lift the patches.",
    features: "DINOv2 patch features in 3D (t-SNE). Drag to rotate.",
  };

  const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl) return;

  const VS = `#version 300 es
  precision highp float;
  layout(location=0) in vec2 aCorner;
  layout(location=1) in vec2 aCell;
  layout(location=2) in vec3 aFeat;
  layout(location=3) in vec3 aSeed;
  uniform float uGrid, uMix, uTime, uWake;
  uniform mat3 uRot;
  uniform vec3 uPointer;
  out vec2 vUv; out vec2 vLocal; out float vT; out float vB; out float vShade;
  const float CAM = ${CAM.toFixed(2)};
  const float PHOTO = ${PHOTO.toFixed(2)};
  const float PI = 3.14159265;
  void main() {
    float cell = 2.0 / uGrid;
    vec2 plane = vec2((aCell.x + 0.5) * cell - 1.0, 1.0 - (aCell.y + 0.5) * cell);

    // staggered flight: centre leaves first, a little randomness keeps it organic
    float delay = 0.6 * length(plane) / 1.4142 + 0.4 * aSeed.x;
    float t = clamp(uMix * 1.6 - delay * 0.6, 0.0, 1.0);
    t = t * t * t * (t * (6.0 * t - 15.0) + 10.0);

    // photo view: the edges break into loose pieces with a ragged boundary
    float edge = max(abs(plane.x), abs(plane.y));
    float thr = 0.64 + 0.24 * aSeed.x;
    float b0 = smoothstep(thr, thr + 0.28, edge);
    float b = step(0.1, b0) * mix(0.4, 1.0, b0);   // either whole or clearly loose: no hairline seams
    vec2 side = abs(plane.x) > abs(plane.y) ? vec2(sign(plane.x), 0.0) : vec2(0.0, sign(plane.y));
    vec2 dir = normalize(mix(normalize(plane), side, 0.6));
    float bob = uWake * sin(uTime * 0.7 + aSeed.z * 2.0 * PI);
    vec2 shift = b * (dir * (0.05 + 0.17 * aSeed.y) + (vec2(aSeed.z, aSeed.x) - 0.5) * 0.07)
               + b * 0.018 * vec2(bob, uWake * cos(uTime * 0.55 + aSeed.y * 2.0 * PI));
    float piece = (1.0 - b * (0.2 + 0.45 * aSeed.y)) * (1.0 - step(0.6, b * aSeed.z));
    float spin = b * (aSeed.x - 0.5) * 0.9 * (1.0 - t);

    // patches near the pointer lift toward the viewer
    vec2 home = plane * PHOTO + shift;
    vec2 d = home - uPointer.xy;
    float lift = uPointer.z * exp(-dot(d, d) / 0.04) * 0.42;

    // rise toward the viewer but keep the on-screen position: patches grow and
    // overlap their neighbours instead of sliding apart and opening seams
    float z0 = b * ((aSeed.y - 0.4) * 0.5 + 0.04 * bob) + lift;
    vec3 onPlane = vec3(home * (CAM - z0) / CAM, z0);
    vec3 inSpace = uRot * (aFeat * ${CLOUD.toFixed(2)});
    vec3 c = mix(onPlane, inSpace, t);
    c.z += sin(PI * t) * 0.45 * (aSeed.y - 0.35);

    float size = mix(cell * PHOTO * piece, cell * 1.2, t);
    vec2 k = (aCorner - 0.5) * size;
    float cs = cos(spin), sn = sin(spin);
    vec3 p = c + vec3(cs * k.x - sn * k.y, sn * k.x + cs * k.y, 0.0);
    vec3 v = p - vec3(0.0, 0.0, CAM);
    float n = 0.1, f = 12.0;
    gl_Position = vec4(CAM * v.x, CAM * v.y, ((f + n) / (n - f)) * v.z + (2.0 * f * n) / (n - f), -v.z);

    vUv = (aCell + vec2(aCorner.x, 1.0 - aCorner.y)) / uGrid;
    vLocal = aCorner;
    vT = t;
    vB = b * (1.0 - t);
    vShade = mix(1.0 + 0.2 * z0, clamp(0.72 + 0.32 * c.z, 0.45, 1.12), t);
  }`;

  const FS = `#version 300 es
  precision highp float;
  in vec2 vUv; in vec2 vLocal; in float vT; in float vB; in float vShade;
  uniform sampler2D uTex;
  out vec4 outColor;
  void main() {
    float r = max(0.2 * vT, 0.12 * step(0.05, vB));
    vec2 q = abs(vLocal - 0.5) - (0.5 - r);
    if (r > 0.0 && length(max(q, 0.0)) > r) discard;
    vec3 col = texture(uTex, vUv).rgb * vShade;
    outColor = vec4(col, 1.0);
  }`;

  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };

  const start = async () => {
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));

    const [data, image] = await Promise.all([
      fetch(figure.dataset.points).then((r) => r.json()),
      new Promise((ok, fail) => { const im = new Image(); im.onload = () => ok(im); im.onerror = fail; im.src = figure.dataset.image; }),
    ]);

    const G = data.grid, N = G * G;
    let seed = 11;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const inst = new Float32Array(N * 8);
    for (let i = 0; i < N; i++) {
      const p = data.points[i];
      inst.set([i % G, Math.floor(i / G), p[0], p[1], p[2], rnd(), rnd(), rnd()], i * 8);
    }

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const ib = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, ib);
    gl.bufferData(gl.ARRAY_BUFFER, inst, gl.STATIC_DRAW);
    [[1, 2, 0], [2, 3, 2], [3, 3, 5]].forEach(([loc, size, off]) => {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 32, off * 4);
      gl.vertexAttribDivisor(loc, 1);
    });

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    gl.useProgram(prog);
    const U = {};
    ["uGrid", "uMix", "uTime", "uWake", "uRot", "uPointer", "uTex"].forEach((n) => (U[n] = gl.getUniformLocation(prog, n)));
    gl.uniform1f(U.uGrid, G);
    gl.uniform1i(U.uTex, 0);
    gl.enable(gl.DEPTH_TEST);

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(stage.clientWidth * dpr), h = Math.round(stage.clientHeight * dpr);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    new ResizeObserver(resize).observe(stage);
    resize();

    // ---- state
    let view = "pixels", mix = 0, target = 0;
    // yaw = drag-controlled base + a gentle sway, so the cloud never sits edge-on for long
    let yawBase = 0, sway = 0, pitch = -0.15, dragging = false, lastX = 0, lastY = 0;
    const ptr = { x: 0, y: 0, s: 0, target: 0 };
    let visible = true, raf = 0, last = performance.now();

    const rotation = (k) => {
      const a = (yawBase + 0.5 * Math.sin(sway * 0.35)) * k, b = pitch * k, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      // R = Rx(b) * Ry(a), column-major
      return new Float32Array([ca, sb * sa, -cb * sa, 0, cb, sb, sa, -sb * ca, cb * ca]);
    };

    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (reduceMotion) mix = target;
      else mix += Math.sign(target - mix) * Math.min(Math.abs(target - mix), dt / FLIGHT);
      if (!dragging && view === "features" && !reduceMotion) sway += dt;
      ptr.s += (ptr.target * (1 - Math.min(1, mix * 4)) - ptr.s) * Math.min(1, dt * 8);

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(U.uMix, mix);
      gl.uniform1f(U.uTime, now / 1000);
      gl.uniform1f(U.uWake, reduceMotion ? 0 : 1);
      gl.uniformMatrix3fv(U.uRot, false, rotation(Math.min(1, mix)));
      gl.uniform3f(U.uPointer, ptr.x, ptr.y, ptr.s);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, N);
      if (visible) raf = requestAnimationFrame(frame);
    };

    const setView = (v) => {
      view = v; target = v === "features" ? 1 : 0;
      figure.dataset.view = v;
      buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.view === v)));
      caption.textContent = CAPTIONS[v];
    };
    buttons.forEach((b) => b.addEventListener("click", () => setView(b.dataset.view)));

    const toPlane = (e) => {
      const r = canvas.getBoundingClientRect();
      return [((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2];
    };
    canvas.addEventListener("pointermove", (e) => {
      const [x, y] = toPlane(e);
      ptr.x = x; ptr.y = y; ptr.target = e.pointerType === "mouse" ? 1 : 0;
      if (dragging) {
        yawBase += (e.clientX - lastX) * 0.008; pitch = Math.max(-1.2, Math.min(1.2, pitch + (e.clientY - lastY) * 0.006));
        lastX = e.clientX; lastY = e.clientY;
      }
    });
    canvas.addEventListener("pointerleave", () => { ptr.target = 0; });
    canvas.addEventListener("pointerdown", (e) => {
      if (view !== "features") return;
      dragging = true; lastX = e.clientX; lastY = e.clientY;
      try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
    });
    const stop = () => { dragging = false; };
    canvas.addEventListener("pointerup", stop);
    canvas.addEventListener("pointercancel", stop);

    new IntersectionObserver((es) => es.forEach((e) => {
      visible = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (visible) { last = performance.now(); raf = requestAnimationFrame(frame); }
    })).observe(stage);

    setView("pixels");
    figure.classList.add("is-live");
    raf = requestAnimationFrame(frame);
  };

  start().catch((err) => { console.warn("patch field disabled:", err); });
})();
