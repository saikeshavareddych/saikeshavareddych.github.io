/* =========================================================================
   Site behaviour: nav, diagram mounting, counters, skill meters, lightbox,
   case-study scrollspy. The backdrop lives in backdrop.js.
   Everything expensive is gated on visibility and on prefers-reduced-motion.
   ========================================================================= */
(function () {
  "use strict";

  document.documentElement.classList.add("js");

  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var coarse = window.matchMedia("(pointer: coarse)").matches;

  /* --- Nav ------------------------------------------------------------- */
  (function nav() {
    var bar = document.querySelector(".nav");
    var toggle = document.querySelector(".nav-toggle");
    var list = document.querySelector(".nav-list");
    if (!bar) return;

    if (toggle && list) {
      var setOpen = function (open) {
        list.classList.toggle("is-open", open);
        toggle.setAttribute("aria-expanded", String(open));
      };
      toggle.addEventListener("click", function () {
        setOpen(toggle.getAttribute("aria-expanded") !== "true");
      });
      list.addEventListener("click", function (e) {
        if (e.target.closest("a")) setOpen(false);
      });
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape") setOpen(false);
      });
      document.addEventListener("click", function (e) {
        if (!list.classList.contains("is-open")) return;
        if (!list.contains(e.target) && !toggle.contains(e.target)) setOpen(false);
      });
    }

    var tick = false;
    window.addEventListener("scroll", function () {
      if (tick) return;
      tick = true;
      requestAnimationFrame(function () {
        bar.classList.toggle("is-scrolled", window.scrollY > 8);
        tick = false;
      });
    }, { passive: true });
  })();

  /* --- Diagrams -------------------------------------------------------- */
  (function diagrams() {
    var slots = document.querySelectorAll("[data-diagram]");
    if (!slots.length || !window.DIAGRAMS) return;

    slots.forEach(function (slot) {
      var make = window.DIAGRAMS[slot.dataset.diagram];
      if (!make) return;
      slot.innerHTML = make();
    });

    /* Flow animation runs only while the diagram is on screen */
    if (reduced || !("IntersectionObserver" in window)) {
      slots.forEach(function (s) { if (!reduced) s.classList.add("is-live"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        en.target.classList.toggle("is-live", en.isIntersecting);
      });
    }, { rootMargin: "80px" });
    slots.forEach(function (s) { io.observe(s); });
  })();

  /* --- Entrance: a single reveal per major section, not per element ----- */
  (function entrance() {
    var items = document.querySelectorAll("[data-enter]");
    if (!items.length) return;
    if (reduced || !("IntersectionObserver" in window)) {
      items.forEach(function (el) { el.classList.add("is-in"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add("is-in");
        io.unobserve(en.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px" });
    items.forEach(function (el) { io.observe(el); });
  })();

  /* --- Count-up metrics ------------------------------------------------ */
  (function counters() {
    var els = document.querySelectorAll("[data-count]");
    if (!els.length) return;

    function run(el) {
      var to = parseFloat(el.dataset.count);
      var dp = (el.dataset.count.split(".")[1] || "").length;
      var pre = el.dataset.prefix || "";
      var suf = el.dataset.suffix || "";
      if (reduced) { el.textContent = pre + to.toFixed(dp) + suf; return; }
      var t0 = performance.now();
      var dur = 1100;
      (function step(now) {
        var p = Math.min((now - t0) / dur, 1);
        var eased = 1 - Math.pow(1 - p, 3);
        el.textContent = pre + (to * eased).toFixed(dp) + suf;
        if (p < 1) requestAnimationFrame(step);
      })(t0);
    }

    if (!("IntersectionObserver" in window)) { els.forEach(run); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        run(en.target);
        io.unobserve(en.target);
      });
    }, { threshold: 0.5 });
    els.forEach(function (el) { io.observe(el); });
  })();

  /* --- Skill meters ---------------------------------------------------- */
  (function skills() {
    var fills = document.querySelectorAll(".skill__fill");
    if (!fills.length) return;
    function fill(el) { el.style.width = (el.dataset.level || 0) + "%"; }
    if (!("IntersectionObserver" in window)) { fills.forEach(fill); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target;
        setTimeout(function () { fill(el); }, reduced ? 0 : Math.random() * 220);
        io.unobserve(el);
      });
    }, { threshold: 0.4 });
    fills.forEach(function (el) { io.observe(el); });
  })();

  /* --- Diagram lightbox ------------------------------------------------ */
  (function lightbox() {
    var box = document.getElementById("lightbox");
    if (!box) return;
    var inner = box.querySelector(".lightbox__inner");
    var closeBtn = box.querySelector(".lightbox__close");
    var lastFocus = null;

    function open(html, labelText) {
      lastFocus = document.activeElement;
      inner.innerHTML = html;
      box.classList.add("is-open");
      box.setAttribute("aria-label", labelText || "Diagram, enlarged");
      document.body.style.overflow = "hidden";
      closeBtn.focus();
    }
    function close() {
      box.classList.remove("is-open");
      inner.innerHTML = "";
      document.body.style.overflow = "";
      if (lastFocus) lastFocus.focus();
    }

    document.querySelectorAll("[data-zoom]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var target = document.getElementById(btn.dataset.zoom);
        if (!target) return;
        open(target.innerHTML, btn.dataset.zoomLabel);
        inner.classList.add("diagram", "is-live");
      });
    });

    closeBtn.addEventListener("click", close);
    box.addEventListener("click", function (e) { if (e.target === box) close(); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && box.classList.contains("is-open")) close();
    });
  })();

  /* --- Case-study rail scrollspy --------------------------------------- */
  (function rail() {
    var links = document.querySelectorAll(".case-rail a");
    if (!links.length || !("IntersectionObserver" in window)) return;

    var map = {};
    var targets = [];
    links.forEach(function (a) {
      var id = a.getAttribute("href").slice(1);
      var el = document.getElementById(id);
      if (!el) return;
      map[id] = a;
      targets.push(el);
    });

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        links.forEach(function (a) { a.classList.remove("is-active"); });
        var a = map[en.target.id];
        if (a) a.classList.add("is-active");
      });
    }, { rootMargin: "-20% 0px -70%" });

    targets.forEach(function (t) { io.observe(t); });
  })();

  /* --- Stagger index for grids and metrics that reveal together ------- */
  document.querySelectorAll(".grid[data-enter], [data-enter] .metrics").forEach(function (g) {
    Array.prototype.forEach.call(g.children, function (c, i) { c.style.setProperty("--i", i); });
  });

  /* --- Cursor-lit panels ---------------------------------------------- */
  if (!coarse) {
    document.addEventListener("pointermove", function (e) {
      var p = e.target.closest && e.target.closest("a.panel");
      if (!p) return;
      var r = p.getBoundingClientRect();
      p.style.setProperty("--mx", (e.clientX - r.left) + "px");
      p.style.setProperty("--my", (e.clientY - r.top) + "px");
    }, { passive: true });
  }

  /* --- Current year ---------------------------------------------------- */
  document.querySelectorAll("[data-year]").forEach(function (el) {
    el.textContent = new Date().getFullYear();
  });
})();
