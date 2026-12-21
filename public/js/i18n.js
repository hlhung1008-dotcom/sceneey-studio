/* Sceneey's Studio — site translation.
 *
 * The pages are written in Traditional Chinese. This script swaps their text for the chosen language
 * using the translation files in /i18n/:
 *
 *   /i18n/<lang>.json          short text: page text, buttons, character names and one-liners, story titles, NEWS…
 *                              { "text": { "<original Chinese>": "<translation>" }, "patterns": { "共 {0} 篇": "{0} posts" } }
 *   /i18n/<lang>/<key>.json    long articles (blog_<character> secret settings, story_<story> full text)
 *                              { "src": "<fingerprint of the Chinese article>", "html": "<translated article>" }
 *
 * Anything without a translation stays in Chinese, so a new or edited text is never broken: it simply
 * shows the original until its translation is added. An article whose Chinese was edited after it was
 * translated (its fingerprint no longer matches) also falls back to the Chinese.
 * `node tools/i18n-check.mjs` lists exactly what still needs translating.
 */
(function () {
  "use strict";
  var SRC = "zh-TW";
  var LANGS = [
    { code: "zh-TW", name: "繁體中文", short: "繁中" },
    { code: "en", name: "English", short: "EN" },
    { code: "ja", name: "日本語", short: "日本語" },
    { code: "ko", name: "한국어", short: "한국어" },
    { code: "zh-CN", name: "简体中文", short: "简中" },
  ];
  var CODES = LANGS.map(function (l) { return l.code; });
  var KEY = "sv-lang";

  function stored() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function store(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }
  function fromBrowser() {
    var list = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ""]);
    for (var i = 0; i < list.length; i++) {
      var l = String(list[i] || "").toLowerCase();
      if (/^zh-(cn|sg|hans)/.test(l)) return "zh-CN";
      if (/^zh/.test(l)) return "zh-TW";
      if (/^ja/.test(l)) return "ja";
      if (/^ko/.test(l)) return "ko";
      if (/^en/.test(l)) return "en";
    }
    return "en";
  }
  var q = (location.search.match(/[?&]lang=([A-Za-z-]+)/) || [])[1];
  if (q && CODES.indexOf(q) >= 0) store(q);
  var LANG = (q && CODES.indexOf(q) >= 0) ? q : (CODES.indexOf(stored()) >= 0 ? stored() : fromBrowser());
  var ON = LANG !== SRC;
  window.SV_LANG = LANG;
  document.documentElement.setAttribute("lang", LANG === "zh-TW" ? "zh-Hant" : LANG === "zh-CN" ? "zh-Hans" : LANG);
  document.documentElement.setAttribute("data-lang", LANG);

  function setLang(code) {
    if (code === LANG) return;
    store(code);
    // Cached articles may be in the old language: drop them so the page reloads them.
    try { for (var i = localStorage.length - 1; i >= 0; i--) { var k = localStorage.key(i); if (/^site_(blog|story)_/.test(k)) localStorage.removeItem(k); } } catch (e) {}
    var url = location.pathname + location.search.replace(/([?&])lang=[A-Za-z-]+&?/, "$1").replace(/[?&]$/, "") + location.hash;
    location.replace(url);
  }
  window.SV_setLang = setLang;

  // ---------- fingerprint of an article (FNV-1a, 32 bit) ----------
  function fp(s) {
    var h = 0x811c9dc5; s = String(s || "");
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return ("0000000" + h.toString(16)).slice(-8) + "-" + s.length;
  }
  window.SV_fingerprint = fp;

  // ---------- long articles: swap the article HTML when its translation is up to date ----------
  if (ON && window.fetch) {
    var _fetch = window.fetch.bind(window);
    window.fetch = function (input, init) {
      var url = typeof input === "string" ? input : (input && input.url) || "";
      var m = url.match(/^(?:https?:\/\/[^/]+)?\/api\/site\?k=((?:blog|story)_[a-z0-9-]{1,40})$/);
      var p = _fetch(input, init);
      if (!m || (init && init.method && init.method !== "GET")) return p;
      var key = m[1];
      return p.then(function (res) {
        if (!res.ok) return res;
        return res.clone().json().then(function (d) {
          if (!d || typeof d.data !== "string" || !d.data) return res;
          return _fetch("/i18n/" + LANG + "/" + key + ".json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (t) {
            if (!t || t.src !== fp(d.data) || typeof t.html !== "string") { if (t) missing("article " + key + " (Chinese was edited after translating)"); else missing("article " + key); return res; }
            d.data = t.html;
            return new Response(JSON.stringify(d), { status: res.status, headers: { "content-type": "application/json; charset=utf-8" } });
          });
        }).catch(function () { return res; });
      });
    };
  }

  // ---------- short text ----------
  var TEXT = null, INIT = {}, PATS = [], DONE = new WeakMap(), MISS = {};
  function missing(s) { if (!MISS[s]) { MISS[s] = 1; } }
  window.SV_i18nMissing = function () { return Object.keys(MISS); };
  var CJK = /[\u3400-\u9fff\uf900-\ufaff]/;
  var ATTRS = ["aria-label", "title", "placeholder", "alt"];
  var SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, NOSCRIPT: 1, TEMPLATE: 1 };

  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
  function compile(pats) {
    return Object.keys(pats || {}).map(function (k) {
      var names = [], re = "^" + esc(k).replace(/\\\{(\d)\\\}/g, function (_, n) { names.push(n); return "([\\s\\S]+?)"; }) + "$";
      return { re: new RegExp(re), names: names, out: pats[k] };
    });
  }
  function lookup(s) {
    if (Object.prototype.hasOwnProperty.call(TEXT, s)) return TEXT[s];
    var c = s.replace(/\s+/g, " ");
    if (c !== s && Object.prototype.hasOwnProperty.call(TEXT, c)) return TEXT[c];
    for (var i = 0; i < PATS.length; i++) {
      var m = PATS[i].re.exec(s);
      if (m) {
        var out = PATS[i].out;
        PATS[i].names.forEach(function (n, j) { var v = m[j + 1]; out = out.split("{" + n + "}").join(lookup(v) || v); });
        return out;
      }
    }
    return null;
  }
  function tr(s) {
    if (!s || !CJK.test(s)) return null;
    var t = s.trim(); if (!t) return null;
    var r = lookup(t);
    if (r == null) { missing(t); return null; }
    if (t === s) return r;
    var a = s.indexOf(t);
    return s.slice(0, a) + r + s.slice(a + t.length);
  }
  function skipEl(el) {
    for (var e = el; e && e.nodeType === 1; e = e.parentNode) {
      if (SKIP[e.tagName] || e.isContentEditable || e.hasAttribute("data-no-i18n")) return true;
    }
    return false;
  }
  // Avatar placeholders show the first character of a name; give them the translated name's first letter.
  function initial(n, v) {
    var t = v.trim(), p = n.parentNode;
    if (t.length !== 1 || !Object.prototype.hasOwnProperty.call(INIT, t)) return null;
    if (!(p.closest && (p.closest(".cc-ph, .wv-ch-img") || (p.parentNode && p.parentNode.tagName === "I")))) return null;
    return v.replace(t, INIT[t]);
  }
  function doText(n) {
    var v = n.data;
    if (DONE.get(n) === v) return;
    if (!n.parentNode || skipEl(n.parentNode)) return;
    var r = initial(n, v);
    if (r == null) r = tr(v);
    if (r != null && r !== v) { DONE.set(n, r); n.data = r; } else DONE.set(n, v);
  }
  function doAttrs(el) {
    for (var i = 0; i < ATTRS.length; i++) {
      var a = ATTRS[i], v = el.getAttribute(a);
      if (v && CJK.test(v)) { var r = tr(v); if (r != null && r !== v) el.setAttribute(a, r); }
    }
  }
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) return doText(root);
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
    if (root.nodeType === 1) { if (SKIP[root.tagName]) return; doAttrs(root); }
    var w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, null), n;
    while ((n = w.nextNode())) { if (n.nodeType === 3) doText(n); else doAttrs(n); }
  }
  function title() { var t = document.title, r = tr(t); if (r && r !== t) document.title = r; }

  function start() {
    walk(document.documentElement); title();
    new MutationObserver(function (list) {
      for (var i = 0; i < list.length; i++) {
        var m = list[i];
        if (m.type === "childList") { for (var j = 0; j < m.addedNodes.length; j++) walk(m.addedNodes[j]); if (m.target && m.target.nodeName === "TITLE") title(); }
        else if (m.type === "characterData") { if (m.target.parentNode && m.target.parentNode.nodeName === "TITLE") title(); else doText(m.target); }
        else if (m.type === "attributes") { var v = m.target.getAttribute(m.attributeName); if (v && CJK.test(v)) { var r = tr(v); if (r != null && r !== v) m.target.setAttribute(m.attributeName, r); } }
      }
    }).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }

  // Hide the page until the translation is in, so Chinese does not flash first (at most 1.5 s).
  var reveal = function () {};
  if (ON) {
    var hide = document.createElement("style");
    hide.textContent = "body{opacity:0!important}";
    document.head.appendChild(hide);
    var shown = false;
    reveal = function () { if (shown) return; shown = true; hide.remove(); };
    setTimeout(reveal, 1500);
    fetch("/i18n/" + LANG + ".json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      TEXT = (d && d.text) || {}; INIT = (d && d.initials) || {}; PATS = compile(d && d.patterns);
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { start(); reveal(); });
      else { start(); reveal(); }
    }).catch(function () { reveal(); });
  }

  // ---------- the language picker ----------
  var CSS = "" +
    "html[lang=ko] body{word-break:keep-all;overflow-wrap:anywhere}" +
    ".svl{position:relative;display:inline-flex;align-self:center;font-family:'M PLUS Rounded 1c',system-ui,sans-serif;z-index:40}" +
    ".svl-btn{display:inline-flex;align-items:center;gap:6px;padding:6px 11px 6px 8px;border:2px solid #4a4547;border-radius:999px;background:#fff;color:#4a4547;font:800 12px/1 'M PLUS Rounded 1c',system-ui,sans-serif;letter-spacing:.03em;cursor:pointer;box-shadow:2px 2px 0 #cfe6f1;transition:transform .25s cubic-bezier(.34,1.5,.64,1),box-shadow .2s;white-space:nowrap}" +
    ".svl-btn:hover,.svl-btn[aria-expanded=true]{transform:translateY(-1px) rotate(-3deg);box-shadow:3px 3px 0 #f6c9d4}" +
    ".svl-btn:focus-visible{outline:2px dashed #4a4547;outline-offset:3px}" +
    ".svl-btn svg{flex:none}" +
    ".svl-car{transition:transform .25s;opacity:.7}.svl-btn[aria-expanded=true] .svl-car{transform:rotate(180deg)}" +
    ".svl-menu{position:absolute;right:-6px;top:calc(100% + 14px);min-width:178px;padding:16px 8px 8px;margin:0;list-style:none;background:#fffdfb;border:2px solid #4a4547;border-radius:16px;box-shadow:5px 5px 0 #f6c9d4,5px 5px 0 2px #4a4547;transform-origin:85% 0;animation:svlIn .32s cubic-bezier(.34,1.5,.64,1) both}" +
    ".svl-menu[hidden]{display:none}" +
    "@keyframes svlIn{from{opacity:0;transform:translateY(-6px) rotate(-4deg) scale(.92)}to{opacity:1;transform:rotate(1.2deg)}}" +
    "@media (prefers-reduced-motion:reduce){.svl-menu{animation:none;transform:rotate(1.2deg)}.svl-btn{transition:none}}" +
    ".svl-tape{position:absolute;left:50%;top:-11px;width:62px;height:20px;margin-left:-31px;background:rgba(169,212,232,.75);transform:rotate(-4deg);border-left:2px dotted rgba(255,255,255,.7);border-right:2px dotted rgba(255,255,255,.7)}" +
    ".svl-head{margin:0 10px 6px;font:700 22px/1 'Corinthia',cursive;color:#c27ba0}" +
    ".svl-opt{display:flex;align-items:center;gap:10px;width:100%;padding:9px 12px;border:0;border-radius:11px;background:none;color:#4a4547;font:700 14px/1.2 'M PLUS Rounded 1c',system-ui,sans-serif;text-align:left;cursor:pointer;transition:background .15s,transform .2s}" +
    ".svl-opt:hover,.svl-opt:focus-visible{background:#fbe1e6;transform:translateX(3px);outline:none}" +
    ".svl-opt[aria-checked=true]{background:#f6c9d4}" +
    ".svl-opt small{margin-left:auto;font:700 10px/1 system-ui,sans-serif;letter-spacing:.08em;color:#8a7d82;text-transform:uppercase}" +
    ".svl-dot{flex:none;width:16px;height:16px;display:grid;place-items:center}" +
    ".svl.mob .svl-btn{padding:6px 9px 6px 7px;border-radius:12px;box-shadow:none;font-size:11px}" +
    ".svl.mob .svl-menu{right:-50px;top:calc(100% + 12px)}";
  var GLOBE = '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><g fill="none" stroke="#4a4547" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9" fill="#cfe6f1"/><path d="M3.5 9.5h17M3.5 14.5h17M12 3c-2.8 2.6-4 5.8-4 9s1.2 6.4 4 9M12 3c2.8 2.6 4 5.8 4 9s-1.2 6.4-4 9"/></g><path d="M19.4 3.2l.5 1.3 1.3.5-1.3.5-.5 1.3-.5-1.3-1.3-.5 1.3-.5z" fill="#c27ba0"/></svg>';
  var CARET = '<svg class="svl-car" viewBox="0 0 10 6" width="9" height="6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="none" stroke="#4a4547" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var HEART = '<svg viewBox="0 0 20 18" width="15" height="14" aria-hidden="true"><path d="M10 16.5C4.5 12.6 1.5 9.6 1.5 6 1.5 3.4 3.5 1.5 5.9 1.5c1.7 0 3.1 1 4.1 2.4 1-1.4 2.4-2.4 4.1-2.4 2.4 0 4.4 1.9 4.4 4.5 0 3.6-3 6.6-8.5 10.5z" fill="#c27ba0" stroke="#4a4547" stroke-width="1.4" stroke-linejoin="round"/></svg>';

  function cur() { for (var i = 0; i < LANGS.length; i++) if (LANGS[i].code === LANG) return LANGS[i]; return LANGS[0]; }
  function build(mobile) {
    var wrap = document.createElement("div");
    wrap.className = "svl" + (mobile ? " mob" : "");
    wrap.setAttribute("data-no-i18n", "");
    var id = "svl-menu-" + Math.random().toString(36).slice(2, 7);
    wrap.innerHTML = '<button type="button" class="svl-btn" aria-haspopup="true" aria-expanded="false" aria-controls="' + id + '" aria-label="Language / 語言">' + GLOBE + '<span>' + cur().short + '</span>' + CARET + '</button>' +
      '<div class="svl-menu" id="' + id + '" role="menu" hidden><span class="svl-tape" aria-hidden="true"></span><p class="svl-head" aria-hidden="true">Language</p>' +
      LANGS.map(function (l) { var on = l.code === LANG; return '<button type="button" class="svl-opt" role="menuitemradio" aria-checked="' + on + '" lang="' + l.code + '" data-code="' + l.code + '"><span class="svl-dot">' + (on ? HEART : "") + "</span>" + l.name + "<small>" + l.code + "</small></button>"; }).join("") +
      "</div>";
    var btn = wrap.firstChild, menu = wrap.lastChild;
    function open(v, focus) {
      menu.hidden = !v; btn.setAttribute("aria-expanded", v ? "true" : "false");
      if (v && focus) { var c = menu.querySelector('[aria-checked="true"]'); if (c) c.focus(); }
    }
    btn.addEventListener("click", function (e) { e.stopPropagation(); open(menu.hidden, e.detail === 0); });
    menu.addEventListener("click", function (e) { var o = e.target.closest(".svl-opt"); if (o) { e.stopPropagation(); open(false); setLang(o.getAttribute("data-code")); } });
    menu.addEventListener("keydown", function (e) {
      var opts = [].slice.call(menu.querySelectorAll(".svl-opt")), i = opts.indexOf(document.activeElement);
      if (e.key === "ArrowDown") { e.preventDefault(); opts[(i + 1) % opts.length].focus(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); opts[(i - 1 + opts.length) % opts.length].focus(); }
      else if (e.key === "Escape") { open(false); btn.focus(); }
    });
    document.addEventListener("click", function (e) { if (!wrap.contains(e.target)) open(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !menu.hidden) { open(false); btn.focus(); } });
    return wrap;
  }
  function mount() {
    if (document.querySelector(".svl")) return true;
    var desk = document.querySelector("header nav .vw-sw:not(.mpill)");
    if (desk) { desk.parentNode.insertBefore(build(false), desk); return true; }
    var menuBtn = document.querySelector("header button[\\:aria-expanded]");
    if (menuBtn) {
      var w = build(true); w.style.marginLeft = "auto"; w.style.marginRight = "8px";
      menuBtn.parentNode.insertBefore(w, menuBtn); return true;
    }
    return false;
  }
  function initPicker() {
    var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
    if (!mount()) { var n = 0, t = setInterval(function () { if (mount() || ++n > 40) clearInterval(t); }, 100); }
  }
  if (!/^\/(m\/)?admin/.test(location.pathname)) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initPicker); else initPicker();
  }
})();
