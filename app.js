/* Page bootstrap for index.html: theme, language, the single digest fetch and rendering.
 * Loaded synchronously in <head> so the saved theme applies before the first paint.
 * A first visit opens in English and the dark theme, whatever the browser prefers. */
(function () {
  "use strict";
  var THEME_KEY = "zro-ui-theme";
  var LANG_KEY = "zro-ui-language";
  var root = document.documentElement;

  function stored(key) { try { return localStorage.getItem(key); } catch (_) { return null; } }
  function store(key, value) { try { localStorage.setItem(key, value); } catch (_) { /* private mode */ } }
  function themeOf(value) { return value === "light" ? "light" : "dark"; }

  var theme = themeOf(stored(THEME_KEY));
  root.setAttribute("data-theme", theme);

  document.addEventListener("DOMContentLoaded", function () {
    var api = window.ZroDashboard;
    var SECTIONS = ["attention", "now", "balance", "supply", "value", "market", "coverage", "dates", "events", "details"];
    var DIGEST = null;
    var DICT = {};
    var enabled = api.LANGUAGES.map(function (l) { return l.code; });
    var params = new URLSearchParams(window.location.search);
    var asked = params.get("lang") || stored(LANG_KEY);
    var lang = enabled.indexOf(asked) >= 0 ? asked : "en";

    function applyStatic() {
      var text = api.staticText(lang, DICT);
      var entry = api.LANGUAGES.filter(function (l) { return l.code === lang; })[0];
      root.lang = (entry && entry.html) || lang;
      document.querySelectorAll("[data-i18n]").forEach(function (node) {
        var key = node.getAttribute("data-i18n");
        if (!text[key]) return;
        // The brand heading keeps its own text node; only the subtitle is translated.
        node.textContent = text[key];
      });
      document.querySelectorAll("[data-i18n-label]").forEach(function (node) {
        var key = node.getAttribute("data-i18n-label");
        if (text[key]) node.setAttribute("aria-label", text[key]);
      });
      document.querySelectorAll("[data-theme-choice]").forEach(function (b) {
        b.setAttribute("aria-pressed", String(b.getAttribute("data-theme-choice") === theme));
      });
    }

    function draw() {
      applyStatic();
      if (!DIGEST) return;
      var parts = api.render(DIGEST, lang, Date.now(), DICT);
      document.getElementById("status").innerHTML = parts.status;
      SECTIONS.forEach(function (id) {
        var box = document.getElementById(id);
        if (!box) return; // a cached index.html can be older than this script
        box.innerHTML = parts[id] || "";
        document.getElementById("s-" + id).hidden = !parts[id];
      });
      document.querySelectorAll(".sec-info").forEach(function (node) { node.innerHTML = parts[node.id] || ""; });
      document.getElementById("version").innerHTML = parts.version || "";
    }

    // "i" boxes: one open at a time; a click elsewhere or Escape closes them.
    function closeInfo(except) {
      document.querySelectorAll("details.info[open]").forEach(function (box) { if (box !== except) box.removeAttribute("open"); });
    }
    document.addEventListener("click", function (e) {
      var box = e.target && e.target.closest ? e.target.closest("details.info") : null;
      closeInfo(box);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      var open = document.querySelector("details.info[open]");
      if (!open) return;
      closeInfo(null);
      var summary = open.querySelector("summary");
      if (summary) summary.focus();
    });

    // A reply for a language the reader has already switched away from is ignored.
    function loadDictionary(code) {
      if (code === "en") { DICT = {}; return Promise.resolve(); }
      return fetch("./i18n/" + code + ".json", { cache: "no-store" })
        .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
        .then(function (d) { if (lang === code) DICT = d && typeof d === "object" ? d : {}; })
        .catch(function () {
          if (lang !== code) return;
          // A missing or broken file falls back to English and says so in the menu.
          DICT = {}; lang = "en";
          var menu = document.getElementById("lang");
          if (menu) menu.value = "en";
        });
    }

    // Language menu: shown whenever more than one language is listed.
    var select = document.getElementById("lang");
    if (api.LANGUAGES.length > 1) {
      api.LANGUAGES.forEach(function (l) {
        var o = document.createElement("option");
        o.value = l.code; o.textContent = l.name; o.selected = l.code === lang;
        select.appendChild(o);
      });
      select.hidden = false;
      select.addEventListener("change", function () {
        var next = enabled.indexOf(select.value) >= 0 ? select.value : "en";
        store(LANG_KEY, next);
        lang = next;
        loadDictionary(next).then(function () { if (lang === next || lang === "en") draw(); });
      });
    }

    document.querySelectorAll("[data-theme-choice]").forEach(function (b) {
      b.addEventListener("click", function () {
        theme = themeOf(b.getAttribute("data-theme-choice"));
        root.setAttribute("data-theme", theme);
        store(THEME_KEY, theme);
        applyStatic();
      });
    });

    // schedule.json: the run schedule from ZRO_monitoring's zro-tracker.yml, published with every
    // production run. Without it the page still renders and the freshness chip says "schedule unknown".
    var scheduleLoad = fetch("./schedule.json", { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (s) { api.setSchedule(s); })
      .catch(function () { api.setSchedule(null); });

    Promise.all([loadDictionary(lang), scheduleLoad]).then(function () {
      applyStatic();
      return fetch("./digest.json", { cache: "no-store" });
    }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }).then(function (d) {
      DIGEST = d;
      draw();
    }).catch(function (e) {
      var box = document.getElementById("err");
      box.className = "err";
      box.textContent = api.staticText(lang, DICT).load_error.replace("{error}", e && e.message ? e.message : "error");
    });

    // Keep the freshness chip honest while the page stays open.
    setInterval(function () { if (DIGEST) document.getElementById("status").innerHTML = api.render(DIGEST, lang, Date.now(), DICT).status; }, 60000);
  });
})();
