/* =========================================================================
   Site backdrop: one particle field that follows a release.
   0 commits braid through three gates, 1 containers, 2 regions, 3 telemetry.
   Scroll drives the morph; the pointer parts the field; a click sends a ping.
   Raw WebGL, no library. Without WebGL the page keeps its plain background.
   ========================================================================= */
(function () {
  "use strict";

  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var coarse = window.matchMedia("(pointer: coarse)").matches;

  var cv = document.createElement("canvas");
  cv.className = "backdrop";
  cv.setAttribute("aria-hidden", "true");
  var gl = cv.getContext("webgl", { alpha: true, antialias: false, depth: false, powerPreference: "low-power" });
  if (!gl) return;

  var VERT = [
    "precision highp float;",
    "attribute vec4 seed; attribute vec3 box; attribute vec4 globe;",
    "uniform float t, stage, aspect, px, alpha, hero, push; uniform vec2 mouse; uniform vec3 ping;",
    "varying vec4 col;",
    "const float PI = 3.14159265;",
    "const vec3 AMBER = vec3(1.0,.573,.27), CYAN = vec3(.27,.816,.91), GREEN = vec3(.247,.84,.545), SLATE = vec3(.35,.45,.64);",

    "vec3 pipeline(out float u){",
    "  u = fract(seed.x + t * (.012 + .016 * seed.y));",
    "  float lane = floor(seed.z * 16.) / 16.;",
    "  float gate = abs(cos(u * PI * 3.));",
    "  float r = .1 + gate * (.5 + 1.25 * seed.w);",
    "  float a = lane * 2. * PI + u * 5. + t * .08 + (seed.y - .5) * .12;",
    "  vec3 p = vec3(mix(-4.6, 4.6, u), cos(a) * r, sin(a) * r);",
    /* a sixth of the field is the three gates themselves: turning rings */
    "  if (seed.w > .84) {",
    "    float n = floor(seed.x * 3.); u = (n * 2. + 1.) / 6.;",
    "    float g = seed.z * 2. * PI + t * (.25 + .1 * n), rr = .5 + .07 * floor(seed.y * 3.);",
    "    p = vec3(mix(-4.6, 4.6, u) + (seed.y - .5) * .08, cos(g) * rr, sin(g) * rr); }",
    "  p.xy = mat2(.956, .292, -.292, .956) * p.xy;",
    "  return p; }",

    "vec3 cluster(){",
    "  vec3 c = floor(box / 1.1 + .5);",
    "  return box + vec3(0., .16 * sin(t * .8 + c.x * .9 + c.z), 0.); }",

    "vec3 telemetry(){",
    "  float x = seed.x * 2. - 1.; float row = floor(seed.z * 24.) / 12. - 1.;",
    "  float w = sin(x * 7. + row * 4. + t * .7) * .16 + sin(x * 17. - t * 1.3 + row * 9.) * .07;",
    "  float spike = exp(-pow((x - sin(t * .15 + row * 2.) * .7) * 9., 2.)) * .75;",
    "  return vec3(x * 3.8, w + spike - .55, row * 2.2); }",

    "void main(){",
    "  float s = clamp(stage, 0., 3.), i = min(floor(s), 2.);",
    "  float m = smoothstep(seed.y * .4, .6 + seed.y * .4, s - i);",
    "  float u; vec3 p0 = pipeline(u), p1 = cluster(), p2 = globe.xyz * 1.55, p3 = telemetry();",
    "  vec3 a = i < .5 ? p0 : (i < 1.5 ? p1 : p2);",
    "  vec3 b = i < .5 ? p1 : (i < 1.5 ? p2 : p3);",
    "  vec3 p = mix(a, b, m);",
    "  float loose = m * (1. - m) * 4.;",
    "  p += loose * .4 * vec3(sin(seed.z * 40. + t), cos(seed.x * 40. + t), sin(seed.w * 40. - t));",

    /* the pipeline and telemetry sway; the cluster and globe turn */
    "  float turn = smoothstep(0., 1., s) * (1. - smoothstep(2., 3., s));",
    "  float yaw = .28 * sin(t * .1) + turn * (.6 + .5 * sin(t * .06)) + mouse.x * .18;",
    "  float pitch = .2 + .12 * smoothstep(2., 3., s) - mouse.y * .12;",
    "  p.xz = mat2(cos(yaw), -sin(yaw), sin(yaw), cos(yaw)) * p.xz;",
    "  p.yz = mat2(cos(pitch), sin(pitch), -sin(pitch), cos(pitch)) * p.yz;",
    "  float z = max(p.z + 5.2, .4);",
    "  vec2 n = p.xy * 2.1 / z; n.x /= max(aspect, .75);",

    /* on wide screens the globe sits right of the text */
    "  n.x += .42 * step(1.1, aspect) * smoothstep(1., 2., s) * (1. - smoothstep(2., 3., s));",

    "  vec2 d = (n - mouse) * vec2(aspect, 1.);",
    "  n += d / (length(d) + .001) * push * exp(-dot(d, d) * 14.);",
    "  vec2 q = (n - ping.xy) * vec2(aspect, 1.); float ring = length(q) - ping.z * 1.4;",
    "  float hit = exp(-ring * ring * 60.) * exp(-ping.z * 1.6);",
    "  n += q / (length(q) + .001) * hit * .12;",

    /* commits enter amber, move cyan, leave the last gate green */
    "  vec3 flow = mix(AMBER, CYAN, smoothstep(.1, .3, u)); flow = mix(flow, GREEN, smoothstep(.8, .88, u));",
    "  vec3 base = seed.w > .88 ? AMBER : mix(SLATE, CYAN, seed.y);",
    "  vec3 c = mix(flow, base, smoothstep(0., 1., s));",
    "  float arc = step(0., globe.w) * smoothstep(1., 1.8, s) * (1. - smoothstep(2.2, 3., s));",
    "  float pulse = exp(-pow(fract(globe.w - t * .18) * 6., 2.));",
    "  c = mix(c, mix(CYAN, AMBER, pulse), arc);",
    "  float glow = 1. + arc * pulse * 1.6 + hit * 1.5;",

    /* keep the text column readable: dimmer on the left on wide screens */
    "  float column = mix(mix(.28, 1., smoothstep(.25, .5, n.x)), 1., max(smoothstep(1.2, 2., s), step(aspect, 1.1)));",
    "  float quiet = mix(column, mix(.42, 1., smoothstep(-.3, .3, n.x)), hero);",
    "  float ends = mix(smoothstep(0., .06, u) * smoothstep(1., .94, u), 1., min(s, 1.));",
    "  col = vec4(c, alpha * quiet * ends * glow * clamp(1.5 - z * .15, .2, 1.) * (.45 + .55 * seed.y));",
    "  gl_Position = vec4(n, 0., 1.);",
    "  gl_PointSize = clamp(px * (1.5 + 1.8 * seed.w) * glow * 5. / z, 1., 9. * px);",
    "}"
  ].join("\n");

  var FRAG = [
    "precision mediump float; varying vec4 col;",
    "void main(){ float d = length(gl_PointCoord - .5);",
    "  gl_FragColor = vec4(col.rgb, 1.) * col.a * smoothstep(.5, .05, d); }"
  ].join("\n");

  function shader(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error("backdrop:", gl.getShaderInfoLog(s));
    return s;
  }
  var prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);

  /* --- Particles: seed(4) box(3) globe(4) ------------------------------ */
  var count = coarse ? 8000 : 24000;
  var data = new Float32Array(count * 11);
  var R = Math.random;

  function onSphere(lat, lon) {
    lat *= Math.PI / 180; lon *= Math.PI / 180;
    return [Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)];
  }
  /* Cloud regions, roughly: Hyderabad, Mumbai, Singapore, Ireland, Virginia, Oregon, Sydney, Sao Paulo */
  var REGIONS = [[17, 78], [19, 73], [1, 104], [53, -8], [38, -78], [45, -120], [-34, 151], [-23, -46]]
    .map(function (r) { return onSphere(r[0], r[1]); });
  var ARCS = [[0, 2], [0, 3], [1, 6], [3, 4], [4, 5], [4, 7], [2, 6], [2, 5], [1, 3]];

  for (var i = 0; i < count; i++) {
    /* a point on one of the 12 edges of one of 45 containers */
    var e = [R() < 0.5 ? -1 : 1, R() < 0.5 ? -1 : 1, R() < 0.5 ? -1 : 1];
    e[Math.floor(R() * 3)] = R() * 2 - 1;
    var cell = [Math.floor(R() * 5) - 2, Math.floor(R() * 3) - 1, Math.floor(R() * 3) - 1];

    var g, w = -1;
    if (R() < 0.3) {
      var arc = ARCS[Math.floor(R() * ARCS.length)], a = REGIONS[arc[0]], b = REGIONS[arc[1]];
      w = R();
      g = [0, 1, 2].map(function (k) { return a[k] * (1 - w) + b[k] * w; });
      var lift = (1 + 0.35 * Math.sin(w * Math.PI)) / Math.hypot(g[0], g[1], g[2]);
      g = g.map(function (v) { return v * lift; });
    } else {
      var y = 1 - 2 * (i + 0.5) / count, r = Math.sqrt(1 - y * y), th = i * 2.399963;
      g = [Math.cos(th) * r, y, Math.sin(th) * r];
    }
    data.set([R(), R(), R(), R(),
      cell[0] * 1.1 + e[0] * 0.36, cell[1] * 1.1 + e[1] * 0.36, cell[2] * 1.1 + e[2] * 0.36,
      g[0], g[1], g[2], w], i * 11);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  [["seed", 4, 0], ["box", 3, 16], ["globe", 4, 28]].forEach(function (x) {
    var loc = gl.getAttribLocation(prog, x[0]);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, x[1], gl.FLOAT, false, 44, x[2]);
  });
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);

  var U = {};
  ["t", "stage", "aspect", "px", "alpha", "hero", "push", "mouse", "ping"].forEach(function (n) {
    U[n] = gl.getUniformLocation(prog, n);
  });

  /* --- Which part of the story this page tells ------------------------- */
  var home = !!document.querySelector(".hero");
  var path = location.pathname;
  var from = home ? 0 : /architecture|resume|contact/.test(path) ? 2 : /project|work/.test(path) ? 1 : 0;
  var span = home ? 3 : 1;

  function targetStage() {
    var max = document.documentElement.scrollHeight - window.innerHeight;
    var s = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) * span : 0;
    var k = Math.min(Math.floor(s), span - 1), f = Math.min(1, Math.max(0, (s - k - 0.25) / 0.5));
    return from + k + f;   /* hold each shape, then move */
  }
  function heroAmount() {
    return home ? Math.max(0, 1 - window.scrollY / (window.innerHeight * 0.7)) : 0;
  }

  var stage = targetStage(), hero = heroAmount();
  var push = 0, moved = false;   /* no dent until there is a cursor */
  var mouse = [0, 0], aim = [0, 0], ping = [0, 0, 9], pingAt = -1e9;

  function toNdc(e) { return [e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2]; }

  function size() {
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    cv.width = Math.round(innerWidth * dpr);
    cv.height = Math.round(innerHeight * dpr);
    gl.viewport(0, 0, cv.width, cv.height);
    gl.uniform1f(U.aspect, innerWidth / innerHeight);
    gl.uniform1f(U.px, dpr);
  }

  function draw(now) {
    gl.clear(gl.COLOR_BUFFER_BIT);
    /* wall clock, so the field carries on across page navigations */
    gl.uniform1f(U.t, reduced ? 20 : (Date.now() / 1000) % 3600);
    gl.uniform1f(U.stage, stage);
    gl.uniform1f(U.hero, innerWidth > 940 ? hero : 0);
    gl.uniform1f(U.alpha, (innerWidth > 940 ? (home ? 0.55 : 0.36) + 0.6 * hero : (home ? 0.4 : 0.28) + 0.15 * hero));
    gl.uniform1f(U.push, push);
    gl.uniform2f(U.mouse, mouse[0], mouse[1]);
    gl.uniform3f(U.ping, ping[0], ping[1], Math.min(9, (now - pingAt) / 1000));
    gl.drawArrays(gl.POINTS, 0, count);
  }

  document.body.prepend(cv);
  size();

  if (reduced) {   /* one still frame, no motion */
    draw(0);
    window.addEventListener("resize", function () { size(); draw(0); });
    return;
  }

  window.addEventListener("resize", size);
  if (!coarse) window.addEventListener("pointermove", function (e) { aim = toNdc(e); moved = true; }, { passive: true });
  window.addEventListener("pointerdown", function (e) {
    ping = toNdc(e); pingAt = performance.now();
  }, { passive: true });

  /* rAF already stops in hidden tabs. Slow GPUs shed particles. */
  var last = 0, slow = 0;
  requestAnimationFrame(function frame(now) {
    requestAnimationFrame(frame);
    var dt = now - last; last = now;
    if (dt < 250) slow = dt > 26 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 45 && count > 3000) { count = Math.floor(count * 0.6); slow = 0; }
    var k = 1 - Math.exp(-Math.min(dt, 100) / 180);
    stage += (targetStage() - stage) * k;
    hero += (heroAmount() - hero) * k;
    if (moved) push += (0.11 - push) * k;
    mouse[0] += (aim[0] - mouse[0]) * k;
    mouse[1] += (aim[1] - mouse[1]) * k;
    draw(now);
  });
})();
