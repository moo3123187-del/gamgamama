/* Unblocked Arcade — hidden browser.
   A small web browser that lives inside the hub. The site itself fetches the
   search results and the readable page text, then draws them in this overlay.
   Web sites are never loaded in a frame, so Chrome never shows its "blocked" page.
   Search-engine addresses (google.com, bing.com, duckduckgo.com, …) run as the
   hub's own search. YouTube video links play in a YouTube embed player.
   Adult sites and adult searches are blocked.

   Open it with Ctrl+Shift+B (or Cmd+Shift+B), or with the small dot in the footer.
   Type "about:blank" (or "about.blank") in the address bar to show the start page.
   The "about:blank" button opens the whole hub in a new about:blank tab. */
(function () {
  "use strict";

  var web = document.getElementById("web");
  if (!web) return;
  var docEl = document.getElementById("webDoc");
  var urlEl = document.getElementById("webUrl");
  var formEl = document.getElementById("webForm");
  var statusEl = document.getElementById("webStatus");
  var lockEl = document.getElementById("webLock");
  var openEl = document.getElementById("webOpen");
  var backBtn = document.getElementById("webBack");
  var fwdBtn = document.getElementById("webFwd");
  var dotBtn = document.getElementById("browserDot");
  var dotBtn2 = document.getElementById("browserDot2");
  var toastEl = document.getElementById("webToast");
  var toastTimer = null;

  var READER = "https://r.jina.ai/";
  var opened = false;
  var stack = [];          /* history entries: start | search | page | video | blocked */
  var at = -1;
  var seq = 0;             /* cancels stale async answers */
  var currentUrl = "";
  var currentTitle = "";
  var openUrl = "";        /* address for the Open ↗ button */

  /* ------------------------------------------------------------ adult filter */
  var BLOCK_DOMAINS = [
    "pornhub.com", "xvideos.com", "xnxx.com", "xhamster.com", "redtube.com", "youporn.com",
    "youjizz.com", "spankbang.com", "eporner.com", "txxx.com", "hqporner.com", "beeg.com",
    "tnaflix.com", "drtuber.com", "motherless.com", "brazzers.com", "bangbros.com",
    "naughtyamerica.com", "realitykings.com", "onlyfans.com", "fansly.com", "chaturbate.com",
    "stripchat.com", "livejasmin.com", "bongacams.com", "cam4.com", "camsoda.com",
    "myfreecams.com", "adultfriendfinder.com", "ashleymadison.com", "hentaihaven.xxx",
    "nhentai.net", "hanime.tv", "rule34.xxx", "rule34.paheal.net", "gelbooru.com", "e621.net",
    "sankakucomplex.com", "danbooru.donmai.us", "yande.re", "fakku.net", "javhd.com",
    "javbus.com", "javmost.com", "literotica.com", "xhamster.desi", "xvideos.es", "porn.com",
    "pornhd.com", "xnxx.tv", "redtube.net", "spankbang.org", "hqporner.to",
    "thumbzilla.com", "xtube.com", "tube8.com", "porntrex.com", "pornone.com", "sex.com",
    "pornpics.com", "sexvid.xxx", "ixxx.com", "nuvid.com", "iceporn.com", "hellporno.com",
    "empflix.com", "pornhublive.com", "camster.com", "sexcams.com", "livecamrips.com"
  ];

  /* Tokens that never belong in a site name or address. Short tokens use exact
     label boundaries so "essex.com" and "sussex.ac.uk" still work. */
  var HOST_TOKENS = [
    "sex", "sexy", "porn", "porno", "pornhub", "xvideos", "xnxx", "xhamster", "redtube", "youporn",
    "youjizz", "spankbang", "eporner", "txxx", "hqporner", "beeg", "tnaflix", "drtuber", "brazzers",
    "onlyfans", "fansly", "chaturbate", "stripchat", "jasmin", "bongacams", "cam4", "camsoda",
    "myfreecams", "camgirl", "camsex", "sexcam", "hentai", "nhentai", "hanime", "rule34",
    "gelbooru", "e621", "sankaku", "danbooru", "yande", "fakku", "javhd", "javbus", "xxx", "nsfw",
    "nude", "nudes", "erotic", "erotica", "milf", "ahegao", "fetish", "bdsm", "pornstar",
    "threesome", "blowjob", "handjob", "cumshot", "orgy", "deepthroat", "upskirt", "xrated",
    "escort", "escorts", "nudist", "boobs", "titties", "pussy", "horny", "sextape", "sexvideo"
  ];

  /* Searches with these words or phrases are refused. */
  var QUERY_RES = [
    /(^|[^a-z])(porn|porno|xxx|hentai|nhentai|nsfw|nude|nudes|onlyfans|fansly|escort|escorts|erotic|erotica|milf|rule34|ahegao|brazzers|xvideos|xnxx|xhamster|redtube|youporn|spankbang|jav|javhd|bdsm|fetish|orgasm|masturbat\w*|blowjob|handjob|cumshot|threesome|deepthroat|upskirt|creampie|sextape|sexcam|camgirl|camsex)([^a-z]|$)/,
    /(^|[^a-z])sex\s+(video|videos|cam|cams|chat|toy|toys|story|stories|pics|photos|gif|gifs|tube|clip|clips|game|games|doll|dolls|tape|tapes|scandal)([^a-z]|$)/,
    /(^|[^a-z0-9])(18\+|r18|r-18|rule\s*34)([^a-z0-9]|$)/,
    /(^|[^a-z])(loli|shota|incest|bestiality|rape)\b/
  ];

  function hostOf(url) {
    var m = String(url || "").match(/^[a-z][a-z0-9+.-]*:\/\/([^\/:?#]+)/i);
    return m ? m[1].toLowerCase() : "";
  }
  function isBlockedUrl(url) {
    var host = hostOf(url);
    if (!host) return false;
    var i;
    for (i = 0; i < BLOCK_DOMAINS.length; i++) {
      if (host === BLOCK_DOMAINS[i] || host.slice(-BLOCK_DOMAINS[i].length - 1) === "." + BLOCK_DOMAINS[i]) return true;
    }
    var path = "";
    try { var u = new URL(url); path = (u.pathname || "") + (u.search || ""); } catch (e) {}
    var hay = (host + path).toLowerCase();
    for (i = 0; i < HOST_TOKENS.length; i++) {
      var re = new RegExp("(^|[^a-z0-9])" + HOST_TOKENS[i] + "([0-9]*)([^a-z0-9]|$)");
      if (re.test(hay)) return true;
    }
    return false;
  }
  function isAdultText(text) {
    var s = " " + String(text || "").toLowerCase() + " ";
    for (var i = 0; i < QUERY_RES.length; i++) if (QUERY_RES[i].test(s)) return true;
    return false;
  }

  /* ------------------------------------------------------------ small helpers */
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function decodeEntities(s) {
    return String(s || "").replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, function (m, e) {
      var k = e.toLowerCase();
      if (k === "amp") return "&";
      if (k === "lt") return "<";
      if (k === "gt") return ">";
      if (k === "quot") return '"';
      if (k === "apos" || k === "#39") return "'";
      if (k === "nbsp") return " ";
      if (k.charAt(0) === "#") {
        var n = k.charAt(1) === "x" ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10);
        if (n >= 32 && n < 1114112) { try { return String.fromCharCode(n); } catch (err) {} }
      }
      return m;
    });
  }
  function cleanMd(s) {
    return decodeEntities(String(s || "").replace(/\*\*\s*\*\*/g, " ").replace(/\*\*|__|`/g, "").replace(/\s+/g, " ").trim());
  }
  function clip(s, n) {
    s = String(s || "");
    return s.length > n ? s.slice(0, n - 1) + "…" : s;
  }
  function plainLen(md) {
    return String(md || "").replace(/!\[[^\]]*\]\([^)]*\)/g, " ").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[#*_>`|\-\[\]()]/g, " ").replace(/\s+/g, " ").trim().length;
  }
  function b64urlDecode(v) {
    try {
      var b = decodeURIComponent(v).replace(/-/g, "+").replace(/_/g, "/");
      while (b.length % 4) b += "=";
      return decodeURIComponent(escape(atob(b)));
    } catch (e) { return ""; }
  }
  function unwrapRedirect(u) {
    try {
      var m = u.match(/^https?:\/\/(?:www\.|html\.|lite\.)?duckduckgo\.com\/l\/\?(?:[^#]*&)?uddg=([^&#]+)/i);
      if (m) return decodeURIComponent(m[1]);
      m = u.match(/^https?:\/\/(?:www\.)?bing\.com\/ck\/a\?[^#]*[?&]u=a1([A-Za-z0-9_\-%=]+)/i);
      if (m) { var d = b64urlDecode(m[1]); if (d) return d; }
      m = u.match(/^https?:\/\/(?:www\.)?google\.[a-z.]+\/url\?(?:[^#]*&)?q=([^&#]+)/i);
      if (m) return decodeURIComponent(m[1]);
    } catch (e) {}
    return u;
  }
  function safeUrl(raw, base) {
    var u = decodeEntities(String(raw == null ? "" : raw).trim());
    if (!u) return "";
    u = unwrapRedirect(u);
    if (/^\/\//.test(u)) u = "https:" + u;
    if (/^https?:\/\//i.test(u)) {
      try { return new URL(u).href; } catch (e) { return ""; }
    }
    if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return "";
    if (base) { try { var r = new URL(u, base).href; return /^https?:/i.test(r) ? r : ""; } catch (e) {} }
    return "";
  }

  /* ------------------------------------------------------------ local cache */
  function cacheGet(key, maxAge) {
    try {
      var raw = localStorage.getItem("ug.web." + key);
      if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o || !o.t || Date.now() - o.t > maxAge) return null;
      return o.v;
    } catch (e) { return null; }
  }
  function cachePut(key, val) {
    try {
      var raw = JSON.stringify({ t: Date.now(), v: val });
      if (raw.length > 200000) return;
      localStorage.setItem("ug.web." + key, raw);
    } catch (e) {}
  }

  /* ------------------------------------------------------------ markdown → html */
  function emph(t) {
    t = t.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    t = t.replace(/__([^_]+)__/g, "<strong>$1</strong>");
    t = t.replace(/~~([^~]+)~~/g, "<del>$1</del>");
    t = t.replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\*)/g, "$1<em>$2</em>");
    return t;
  }
  function inlineMd(src, baseUrl, depth) {
    depth = depth || 0;
    if (depth > 8) return esc(src);
    var s = String(src == null ? "" : src);
    var out = "", plain = "", i = 0;
    function flush() { if (plain) { out += emph(esc(plain)); plain = ""; } }
    while (i < s.length) {
      var c = s.charAt(i);
      if (c === "\\" && i + 1 < s.length && /[\\`*_{}\[\]()#+\-.!>]/.test(s.charAt(i + 1))) {
        plain += s.charAt(i + 1); i += 2; continue;
      }
      if (c === "`") {
        var jc = s.indexOf("`", i + 1);
        if (jc > i) { flush(); out += "<code>" + esc(s.slice(i + 1, jc)) + "</code>"; i = jc + 1; continue; }
      }
      var isImg = c === "!" && s.charAt(i + 1) === "[";
      if (c === "[" || isImg) {
        var start = isImg ? i + 2 : i + 1;
        var d = 0, j = start;
        for (; j < s.length; j++) {
          var cj = s.charAt(j);
          if (cj === "\\" && j + 1 < s.length) { j++; continue; }
          if (cj === "[") d++;
          else if (cj === "]") { if (d === 0) break; d--; }
        }
        if (j < s.length && s.charAt(j + 1) === "(") {
          var k = j + 2, pd = 0;
          for (; k < s.length; k++) {
            var ck = s.charAt(k);
            if (ck === "(") pd++;
            else if (ck === ")") { if (pd === 0) break; pd--; }
            else if (ck === "\n") break;
          }
          if (k < s.length && s.charAt(k) === ")") {
            var label = s.slice(start, j), inside = s.slice(j + 2, k).trim();
            var url = safeUrl(inside.replace(/\s+(?:"[^"]*"|'[^']*')\s*$/, "").trim(), baseUrl);
            flush();
            if (isImg) {
              if (url) out += '<img class="web-img" src="' + esc(url) + '" alt="' + esc(label) + '" loading="lazy" referrerpolicy="no-referrer">';
              else out += esc(label);
            } else {
              var inner = inlineMd(label, baseUrl, depth + 1);
              out += url ? '<a href="' + esc(url) + '" data-web-link="1" rel="noopener noreferrer">' + inner + "</a>" : inner;
            }
            i = k + 1; continue;
          }
        }
      }
      plain += c; i++;
    }
    flush();
    return out;
  }
  function splitRow(line) {
    var t = line.trim().replace(/^\|/, "").replace(/\|$/, "");
    var cells = [], cur = "";
    for (var i = 0; i < t.length; i++) {
      var c = t.charAt(i);
      if (c === "\\" && i + 1 < t.length) { cur += t.charAt(++i); continue; }
      if (c === "|") { cells.push(cur.trim()); cur = ""; continue; }
      cur += c;
    }
    cells.push(cur.trim());
    return cells;
  }
  function mdToHtml(md, baseUrl) {
    var lines = String(md || "").replace(/\r\n?/g, "\n").split("\n");
    var html = "", para = [], list = null, quote = [], table = null, code = null;
    function il(t) { return inlineMd(t, baseUrl, 0); }
    function flushPara() {
      if (!para.length) return;
      var parts = [];
      for (var i = 0; i < para.length; i++) {
        var hard = /  $/.test(para[i]);
        parts.push(il(para[i].trim()));
        if (hard && i < para.length - 1) parts.push("<br>");
      }
      html += "<p>" + parts.join("") + "</p>";
      para = [];
    }
    function flushList() {
      if (!list) return;
      html += "<" + list.tag + ">" + list.items.map(function (it) { return "<li>" + il(it) + "</li>"; }).join("") + "</" + list.tag + ">";
      list = null;
    }
    function flushQuote() {
      if (!quote.length) return;
      html += "<blockquote><p>" + quote.map(il).join("<br>") + "</p></blockquote>";
      quote = [];
    }
    function flushTable() {
      if (!table) return;
      var t = table; table = null;
      var h = '<div class="web-table"><table><thead><tr>';
      for (var i = 0; i < t.head.length; i++) h += "<th>" + il(t.head[i]) + "</th>";
      h += "</tr></thead><tbody>";
      for (var r = 0; r < t.rows.length; r++) {
        h += "<tr>";
        for (var c = 0; c < t.head.length; c++) h += "<td>" + il(t.rows[r][c] || "") + "</td>";
        h += "</tr>";
      }
      html += h + "</tbody></table></div>";
    }
    function flushAll() { flushPara(); flushList(); flushQuote(); flushTable(); }
    for (var n = 0; n < lines.length; n++) {
      var raw = lines[n];
      var line = raw.replace(/\s+$/, "");
      if (code) {
        if (/^\s*```/.test(line)) { html += "<pre><code>" + esc(code.join("\n")) + "</code></pre>"; code = null; }
        else code.push(raw);
        continue;
      }
      if (/^\s*```/.test(line)) { flushAll(); code = []; continue; }
      if (!line.trim()) { flushAll(); continue; }
      var h = line.match(/^(#{1,6})\s+(.*?)\s*#*$/);
      if (h) {
        flushAll();
        var lv = h[1].length;
        var tag = lv <= 1 ? "h2" : lv === 2 ? "h3" : "h4";
        html += "<" + tag + ">" + il(h[2]) + "</" + tag + ">";
        continue;
      }
      if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { flushAll(); html += "<hr>"; continue; }
      var q = line.match(/^\s*>\s?(.*)$/);
      if (q) { flushPara(); flushList(); flushTable(); quote.push(q[1]); continue; }
      if (/^\s*\|.*\|\s*$/.test(line) && n + 1 < lines.length && /^\s*\|?[\s:|-]+\|[\s:|-]*$/.test(lines[n + 1]) && /-/.test(lines[n + 1])) {
        flushAll();
        table = { head: splitRow(line), rows: [] };
        n++;
        continue;
      }
      if (table) {
        if (/^\s*\|.*\|\s*$/.test(line)) { table.rows.push(splitRow(line)); continue; }
        flushTable();
      }
      var li = line.match(/^\s*([-*+]|\d+[.)])\s+(.*)$/);
      if (li) {
        flushPara(); flushQuote(); flushTable();
        var tag2 = /\d/.test(li[1].charAt(0)) ? "ol" : "ul";
        if (list && list.tag !== tag2) flushList();
        if (!list) list = { tag: tag2, items: [] };
        list.items.push(li[2].trim());
        continue;
      }
      if (list && /^\s{2,}\S/.test(raw)) { list.items[list.items.length - 1] += " " + line.trim(); continue; }
      if (list) flushList();
      if (quote.length) flushQuote();
      para.push(raw.replace(/^\s+/, ""));
    }
    if (code) html += "<pre><code>" + esc(code.join("\n")) + "</code></pre>";
    flushAll();
    return html;
  }

  /* ------------------------------------------------------------ html → clean article (fallback readers) */
  var WALL_RE = /(just a moment\.\.\.|checking your browser|enable javascript and cookies to continue|you've been blocked by network security|attention required! \| cloudflare|access denied|unusual traffic|google\.com\/sorry|are you a robot|verify you are human|complete the following challenge|bots use duckduckgo|robot check|ddos-guard|please enable cookies|before you continue to google)/i;
  var BLOCK_TAGS = { P: 1, DIV: 1, SECTION: 1, ARTICLE: 1, MAIN: 1, HEADER: 1, FOOTER: 1, ASIDE: 1, UL: 1, OL: 1, LI: 1, TABLE: 1, TR: 1, TD: 1, TH: 1, H1: 1, H2: 1, H3: 1, H4: 1, H5: 1, H6: 1, BLOCKQUOTE: 1, PRE: 1, FIGURE: 1, FIGCAPTION: 1, DL: 1, DT: 1, DD: 1, HR: 1, NAV: 1, FORM: 1 };
  function absAttr(el, name, base) {
    var v = el.getAttribute(name);
    if (!v) return "";
    return safeUrl(v, base);
  }
  function imgSrc(el, base) {
    var v = el.getAttribute("data-src") || el.getAttribute("data-original") || el.getAttribute("data-lazy-src") || el.getAttribute("src") || "";
    if (!v) {
      var ss = el.getAttribute("srcset") || el.getAttribute("data-srcset") || "";
      if (ss) v = ss.split(",")[0].trim().split(/\s+/)[0] || "";
    }
    if (!v || /^data:/i.test(v)) return "";
    return safeUrl(v, base);
  }
  function htmlArticle(html, baseUrl) {
    var doc;
    try { doc = new DOMParser().parseFromString(String(html || ""), "text/html"); } catch (e) { return { error: "bad html" }; }
    if (!doc || !doc.body) return { error: "This site did not send a readable page." };
    var title = cleanMd(doc.title || "");
    var rawText = (doc.body.textContent || "").replace(/\s+/g, " ").trim();
    if (WALL_RE.test(title) || WALL_RE.test(rawText.slice(0, 600))) return { error: "This site refused the reader (bot check or sign-in wall). Try again in a moment, or open it in a new tab." };
    var junk = doc.querySelectorAll("script,style,noscript,template,svg,canvas,iframe,object,embed,form,input,select,textarea,button,nav,header,footer,aside,[role=navigation],[role=banner],[role=contentinfo],[aria-hidden=true]");
    for (var i = junk.length - 1; i >= 0; i--) if (junk[i].parentNode) junk[i].parentNode.removeChild(junk[i]);
    /* pick the best content container: most paragraph text wins */
    var best = null, bestScore = 0;
    var cands = doc.body.querySelectorAll("article, main, [role=main], div, section");
    for (i = 0; i < cands.length && i < 1500; i++) {
      var el = cands[i], ps = el.querySelectorAll("p"), sc = 0;
      for (var k = 0; k < ps.length; k++) { var tl = (ps[k].textContent || "").trim().length; if (tl > 25) sc += tl; }
      if (el.tagName === "ARTICLE" || el.tagName === "MAIN") sc *= 1.25;
      if (sc > bestScore) { bestScore = sc; best = el; }
    }
    var root = bestScore >= 120 ? best : doc.body;
    var out = [], outLen = 0, LIMIT = 120000;
    function push(s) { if (outLen < LIMIT) { out.push(s); outLen += s.length; } }
    function inlineKids(node, depth) {
      var s = "", ch = node.childNodes;
      for (var j = 0; j < ch.length; j++) {
        var c = ch[j];
        if (c.nodeType === 3) { s += esc(c.nodeValue || ""); continue; }
        if (c.nodeType !== 1) continue;
        var tag = c.tagName;
        if (tag === "BR") { s += "<br>"; continue; }
        if (tag === "IMG") {
          var src = imgSrc(c, baseUrl);
          if (src) s += '<img class="web-img" src="' + esc(src) + '" alt="' + esc(c.getAttribute("alt") || "") + '" loading="lazy" referrerpolicy="no-referrer">';
          continue;
        }
        if (tag === "A") {
          var href = absAttr(c, "href", baseUrl), inner = inlineKids(c, depth + 1);
          if (!inner.trim()) continue;
          if (href && !/^#/.test(href)) s += '<a href="' + esc(href) + '" data-web-link="1" rel="noopener noreferrer">' + inner + "</a>";
          else s += inner;
          continue;
        }
        if (tag === "STRONG" || tag === "B") { s += "<strong>" + inlineKids(c, depth + 1) + "</strong>"; continue; }
        if (tag === "EM" || tag === "I" || tag === "CITE") { s += "<em>" + inlineKids(c, depth + 1) + "</em>"; continue; }
        if (tag === "CODE" || tag === "KBD" || tag === "SAMP") { s += "<code>" + esc(c.textContent || "") + "</code>"; continue; }
        if (tag === "DEL" || tag === "S") { s += "<del>" + inlineKids(c, depth + 1) + "</del>"; continue; }
        if (BLOCK_TAGS[tag] || tag === "SCRIPT" || tag === "STYLE") {
          if (depth < 40) s += blockEl(c, depth + 1);
          continue;
        }
        s += inlineKids(c, depth + 1);
      }
      return s;
    }
    function tableHtml(tb, depth) {
      var h = '<div class="web-table"><table>';
      var rows = tb.querySelectorAll("tr");
      for (var r = 0; r < rows.length && r < 200; r++) {
        h += "<tr>";
        var cells = rows[r].children;
        for (var c = 0; c < cells.length && c < 30; c++) {
          var ct = cells[c], tg = ct.tagName === "TH" ? "th" : "td";
          var txt = inlineKids(ct, depth + 1).replace(/<\/?(?:p|div|figure)>/g, "").trim();
          h += "<" + tg + ">" + txt + "</" + tg + ">";
        }
        h += "</tr>";
      }
      return h + "</table></div>";
    }
    function blockEl(el, depth) {
      if (outLen >= LIMIT || depth > 40) return "";
      var tag = el.tagName;
      if (tag === "SCRIPT" || tag === "STYLE" || tag === "TEMPLATE" || tag === "SVG") return "";
      if (tag === "H1" || tag === "H2") return "<h2>" + inlineKids(el, depth + 1).trim() + "</h2>";
      if (tag === "H3") return "<h3>" + inlineKids(el, depth + 1).trim() + "</h3>";
      if (tag === "H4" || tag === "H5" || tag === "H6") return "<h4>" + inlineKids(el, depth + 1).trim() + "</h4>";
      if (tag === "P") { var p = inlineKids(el, depth + 1).trim(); return p && plainLen(p) > 0 ? "<p>" + p + "</p>" : ""; }
      if (tag === "HR") return "<hr>";
      if (tag === "PRE") return "<pre><code>" + esc((el.textContent || "").slice(0, 20000)) + "</code></pre>";
      if (tag === "BLOCKQUOTE") { var bq = childrenBlocks(el, depth + 1); return bq ? "<blockquote>" + bq + "</blockquote>" : ""; }
      if (tag === "UL" || tag === "OL") {
        var h = "<" + tag.toLowerCase() + ">", lis = el.children;
        for (var i = 0; i < lis.length && i < 200; i++) {
          if (lis[i].tagName !== "LI") continue;
          var li = inlineKids(lis[i], depth + 1).trim();
          if (li) h += "<li>" + li + "</li>";
        }
        return h + "</" + tag.toLowerCase() + ">";
      }
      if (tag === "TABLE") return tableHtml(el, depth);
      if (tag === "IMG") { var src = imgSrc(el, baseUrl); return src ? '<img class="web-img" src="' + esc(src) + '" alt="' + esc(el.getAttribute("alt") || "") + '" loading="lazy" referrerpolicy="no-referrer">' : ""; }
      if (tag === "FIGURE") return childrenBlocks(el, depth + 1);
      return childrenBlocks(el, depth + 1);
    }
    function childrenBlocks(el, depth) {
      var html = "", run = "";
      var ch = el.childNodes;
      function flushRun() {
        var t = run.replace(/<br>\s*$/g, "").trim();
        if (t && plainLen(t) > 0) html += "<p>" + t + "</p>";
        run = "";
      }
      for (var j = 0; j < ch.length; j++) {
        var c = ch[j];
        if (c.nodeType === 3) { run += esc(c.nodeValue || ""); continue; }
        if (c.nodeType !== 1) continue;
        var tg = c.tagName;
        if (tg === "BR") { run += "<br>"; continue; }
        if (tg === "IMG" || tg === "A" || tg === "STRONG" || tg === "B" || tg === "EM" || tg === "I" || tg === "CODE" || tg === "SPAN" || tg === "SMALL" || tg === "SUP" || tg === "SUB" || tg === "MARK" || tg === "DEL" || tg === "TIME" || tg === "ABBR" || tg === "U" || tg === "FONT") {
          run += inlineKids({ childNodes: [c] }, depth + 1);
          continue;
        }
        flushRun();
        var piece = blockEl(c, depth + 1);
        if (piece) html += piece;
        if (outLen >= LIMIT) break;
      }
      flushRun();
      return html;
    }
    var artHtml = blockEl(root, 0);
    var plain = plainLen(artHtml);
    if (plain < 40) return { error: "This site did not send a readable page. It may need scripts or a login. Open it in a new tab if you need the full site." };
    if (plain > LIMIT) artHtml = artHtml.slice(0, LIMIT) + "…";
    return { title: title || hostOf(baseUrl), url: baseUrl, published: "", note: plain < 700 ? "Only a little text could be read from this site. It may need scripts or a login; open it in a new tab for the full site." : "", html: artHtml };
  }

  /* ------------------------------------------------------------ network */
  function request(url, ms, cb) {
    var done = false, xhr;
    try { xhr = new XMLHttpRequest(); } catch (e) { cb("network", ""); return; }
    try {
      xhr.open("GET", url, true);
      xhr.timeout = ms || 30000;
      xhr.onload = function () {
        if (done) return; done = true;
        cb(xhr.status >= 200 && xhr.status < 300 ? null : xhr.status, xhr.responseText || "");
      };
      xhr.onerror = function () { if (done) return; done = true; cb("network", ""); };
      xhr.ontimeout = function () { if (done) return; done = true; cb("timeout", ""); };
      xhr.send();
    } catch (e) { if (!done) { done = true; cb("network", ""); } }
  }
  function readerRequest(target, ms, cb) {
    request(READER + String(target).replace(/#.*$/, ""), ms || 45000, cb);
  }

  /* ------------------------------------------------------------ search */
  function parseDDG(text) {
    var m = String(text || "").match(/Markdown Content:\s*\n([\s\S]*)$/);
    if (!m) return [];
    if (/complete the following challenge|bots use DuckDuckGo/i.test(text)) return [];
    var lines = m[1].split(/\r?\n/), out = [], cur = null;
    function push() {
      if (!cur) return;
      if (cur.url) out.push(cur);
      cur = null;
    }
    for (var i = 0; i < lines.length; i++) {
      var ln = lines[i].trim();
      var r = ln.match(/^(\d+)\.\s*\[(.+?)\]\((.+?)\)\s*$/);
      if (r) {
        push();
        cur = { title: cleanMd(r[2]), url: safeUrl(r[3], "https://duckduckgo.com/"), snippet: "", site: "" };
        continue;
      }
      if (!cur) continue;
      if (!ln) continue;
      if (/^(Feedback|Settings|Next Page|Previous|Safe search|Region)/i.test(ln) && cur.snippet) { push(); continue; }
      ln = cleanMd(ln);
      if (/^[a-z0-9.-]+\.[a-z]{2,}(:\d+)?(\/\S*)?$/i.test(ln) && cur.snippet && !cur.site) { cur.site = ln; continue; }
      if (!cur.snippet) cur.snippet = ln;
      else if (cur.snippet.length < 320) cur.snippet += (cur.snippet ? " " : "") + ln;
    }
    push();
    return filterResults(out);
  }
  function filterResults(list) {
    var safe = [], seen = {};
    for (var i = 0; i < list.length; i++) {
      var x = list[i];
      if (!x || !x.url || !/^https?:\/\//i.test(x.url)) continue;
      if (seen[x.url]) continue;
      if (isBlockedUrl(x.url) || isAdultText(x.title) || isAdultText(x.snippet)) continue;
      seen[x.url] = 1;
      if (!x.site) x.site = hostOf(x.url);
      x.title = x.title || hostOf(x.url);
      safe.push(x);
      if (safe.length >= 24) break;
    }
    return safe;
  }
  function searchDDG(q, cb) {
    var target = "https://lite.duckduckgo.com/lite/?q=" + encodeURIComponent(q) + "&kl=us-en&kp=1";
    readerRequest(target, 16000, function (err, text) {
      if (err) { cb(err, []); return; }
      var list = parseDDG(text);
      cb(list.length ? null : "empty", list);
    });
  }
  function searchWiki(q, cb) {
    request("https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=" + encodeURIComponent(q) + "&format=json&origin=*&srlimit=8", 9000, function (err, text) {
      var out = [];
      if (!err) {
        try {
          var j = JSON.parse(text), list = (j.query && j.query.search) || [];
          for (var i = 0; i < list.length; i++) {
            var sn = decodeEntities(String(list[i].snippet || "").replace(/<[^>]+>/g, ""));
            out.push({
              title: decodeEntities(String(list[i].title || "")),
              url: "https://en.wikipedia.org/wiki/" + encodeURIComponent(String(list[i].title || "").replace(/ /g, "_")),
              snippet: sn, site: "en.wikipedia.org"
            });
          }
        } catch (e) {}
      }
      cb(err, out);
    });
  }
  function searchIA(q, cb) {
    request("https://api.duckduckgo.com/?q=" + encodeURIComponent(q) + "&format=json&no_html=1&skip_disambig=1", 9000, function (err, text) {
      var out = [];
      if (!err) {
        try {
          var d = JSON.parse(text);
          if (d.AbstractURL && d.AbstractText) out.push({ title: d.Heading || "Instant answer", url: d.AbstractURL, snippet: decodeEntities(d.AbstractText), site: hostOf(d.AbstractURL) });
          var rel = d.RelatedTopics || [];
          function addT(t) { if (t && t.FirstURL && t.Text) out.push({ title: cleanMd(String(t.Text).split(" - ")[0]).slice(0, 90), url: t.FirstURL, snippet: decodeEntities(String(t.Text)), site: hostOf(t.FirstURL) }); }
          for (var i = 0; i < rel.length && out.length < 16; i++) {
            if (rel[i] && rel[i].Topics) { for (var k = 0; k < rel[i].Topics.length && out.length < 16; k++) addT(rel[i].Topics[k]); }
            else addT(rel[i]);
          }
        } catch (e) {}
      }
      cb(err, out);
    });
  }
  function doSearch(q, cb) {
    var ck = "s:" + String(q).toLowerCase().replace(/\s+/g, " ");
    var hit = cacheGet(ck, 15 * 60 * 1000);
    if (hit && hit.list && hit.list.length) { cb(null, hit.list, hit.source); return; }
    var got = { ddg: [], wiki: [], ia: [] }, left = 3, finished = false, timer = null;
    function finish() {
      if (finished) return;
      finished = true; if (timer) clearTimeout(timer);
      var merged = [], seen = {}, seenT = {};
      function add(list, n) {
        for (var i = 0; i < list.length && (!n || i < n); i++) {
          var x = list[i]; if (!x || !x.url) continue;
          var key = String(x.url).replace(/[#?].*$/, "").replace(/\/$/, "").toLowerCase();
          var tk = String(x.title || "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 40);
          if (seen[key] || (tk && seenT[tk])) continue;
          seen[key] = 1; if (tk) seenT[tk] = 1;
          merged.push(x);
        }
      }
      add(got.ia, 3);
      add(got.ddg);
      add(got.wiki);
      add(got.ia.slice(3));
      merged = filterResults(merged).slice(0, 22);
      var source = got.ddg.length ? ("DuckDuckGo" + (got.wiki.length ? " + Wikipedia" : "")) : (got.wiki.length ? ("Wikipedia" + (got.ia.length ? " + DuckDuckGo answers" : "")) : "DuckDuckGo answers");
      if (!got.ddg.length && !got.wiki.length && !got.ia.length) source = "Search";
      if (merged.length) cachePut(ck, { list: merged, source: source });
      cb(null, merged, source);
    }
    function one() { left--; if (left <= 0) finish(); }
    searchDDG(q, function (err, list) { got.ddg = !err && list ? list : []; one(); });
    searchWiki(q, function (err, list) { got.wiki = list || []; one(); });
    searchIA(q, function (err, list) { got.ia = list || []; one(); });
    timer = setTimeout(finish, 15000);
  }

  /* ------------------------------------------------------------ page fetching */
  function finishPage(url, page, cb) {
    cachePut("p:" + url, page);
    cb(null, page);
  }
  function fetchPage(url, onStatus, cb) {
    var hit = cacheGet("p:" + url, 30 * 60 * 1000);
    if (hit && hit.html) { cb(null, hit); return; }
    readerRequest(url, 25000, function (err, text) {
      var firstErr = "", page = null;
      if (!err) {
        page = parseReader(text, url);
        if (page && !page.error) { finishPage(url, page, cb); return; }
        firstErr = page && page.error ? page.error : "";
      } else {
        firstErr = err === 429 ? "The reader is busy (rate limit). Wait a minute, then try again." :
          err === "timeout" ? "The page took too long to answer. Try again." : "";
      }
      if (onStatus) onStatus("Trying another reader for " + hostOf(url) + "…");
      /* fallback 1: allorigins raw HTML → hub readability */
      request("https://api.allorigins.win/get?url=" + encodeURIComponent(url), 14000, function (err2, body2) {
        if (!err2) {
          try {
            var j = JSON.parse(body2), html = j && j.contents;
            if (html && typeof html === "string" && html.length > 200) {
              var p2 = htmlArticle(html, url);
              if (p2 && !p2.error) { finishPage(url, p2, cb); return; }
              if (p2 && p2.error && !firstErr) firstErr = p2.error;
            }
          } catch (e) {}
        }
        if (onStatus) onStatus("Trying a third reader for " + hostOf(url) + "…");
        /* fallback 2: microlink body HTML → hub readability */
        request("https://api.microlink.io/?url=" + encodeURIComponent(url) + "&meta=false&data.text.selector=body", 14000, function (err3, body3) {
          if (!err3) {
            try {
              var m = JSON.parse(body3);
              if (m && m.status === "success" && m.data && typeof m.data.text === "string" && m.data.text.length > 120) {
                var p3 = htmlArticle(m.data.text, url);
                if (p3 && !p3.error) { finishPage(url, p3, cb); return; }
              }
            } catch (e) {}
          }
          cb(firstErr || "This site did not send a readable page. It may need scripts or a login.", null);
        });
      });
    });
  }

  /* ------------------------------------------------------------ page reader (markdown) */
  function parseReader(text, reqUrl) {
    var body = String(text || ""), title = "", src = reqUrl, published = "", warnings = "";
    var cut = body.indexOf("Markdown Content:");
    if (cut >= 0) {
      var head = body.slice(0, cut);
      body = body.slice(cut + "Markdown Content:".length).replace(/^\s*\n/, "");
      title = ((head.match(/^Title:\s*(.*)$/m) || [])[1] || "").trim();
      var s = (head.match(/^URL Source:\s*(\S+)/m) || [])[1];
      if (s) src = safeUrl(s, reqUrl) || reqUrl;
      published = ((head.match(/^Published Time:\s*(.*)$/m) || [])[1] || "").trim();
      var wm = head.match(/^Warning:\s*(.*)$/gm);
      if (wm) warnings = wm.join(" ");
      if (/google\.[a-z.]+\/sorry/i.test(head)) {
        return { error: "Google refused the reader with a bot check. Use the search box on the start page, or open Google in a new tab." };
      }
      if (WALL_RE.test(head) || WALL_RE.test(body.slice(0, 600))) {
        return { error: "This site refused the reader (bot check or sign-in wall). Try again in a moment, or open it in a new tab." };
      }
    } else {
      var t = body.trim();
      if (t.charAt(0) === "{") {
        try {
          var j = JSON.parse(t);
          var e = j.readableMessage || j.message || "";
          if (j.code === 429) return { error: "The reader is busy (rate limit). Wait a minute and try again." };
          return { error: e || "The reader could not open this page." };
        } catch (e2) {}
      }
      if (!t) return { error: "The page returned no text." };
      body = t;
    }
    title = cleanMd(title);
    var lines = body.split(/\r?\n/), first = -1;
    for (var i = 0; i < lines.length; i++) { if (lines[i].trim()) { first = i; break; } }
    if (first >= 0) {
      var hm = lines[first].match(/^#\s+(.*)$/);
      if (hm && cleanMd(hm[1]).toLowerCase() === title.toLowerCase()) lines.splice(first, 1);
    }
    body = lines.join("\n");
    var len = plainLen(body);
    var note = "";
    if (len < 40) return { error: "This site did not send a readable page. It may need scripts or a login. Open it in a new tab if you need the full site." };
    if (len < 700) note = "Only a little text could be read from this site. It may need scripts or a login; open it in a new tab for the full site.";
    else if (/maybe not yet fully loaded|cached snapshot/i.test(warnings)) note = "The reader used a cached copy of this page. Reload in a moment for the newest text.";
    return { title: title, url: src, published: published, note: note, html: mdToHtml(body, src) };
  }

  /* ------------------------------------------------------------ address parsing */
  function urlFromInput(s) {
    if (/^https?:\/\//i.test(s)) { try { return new URL(s).href; } catch (e) { return ""; } }
    if (/^localhost(:\d+)?([\/?#].*)?$/i.test(s)) return "http://" + s;
    if (/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+(:\d+)?([\/?#]\S*)?$/i.test(s) && !/\s/.test(s)) {
      try { return new URL("https://" + s).href; } catch (e) { return ""; }
    }
    return "";
  }
  var ABOUT_RE = /^about[:.](\/{0,2})?(blank|home|newtab|start)\/?$/i;
  /* Search engines: their home pages and result pages run as the hub search. */
  var SE_HOSTS = /^(?:www\.|m\.|search\.|news\.)?(?:google\.[a-z.]+|bing\.com|duckduckgo\.com|yahoo\.com|search\.yahoo\.com|search\.brave\.com|yandex\.[a-z]+|startpage\.com|ecosia\.org|search\.marginalia\.nu|marginalia-search\.com|qwant\.com|mojeek\.com|baidu\.com|ya\.ru|ask\.com|aol\.com|searx\.be)$/i;
  function searchEngineInfo(u) {
    try {
      var o = new URL(u), host = o.hostname.toLowerCase();
      if (!SE_HOSTS.test(host)) return null;
      var q = o.searchParams.get("q") || o.searchParams.get("query") || o.searchParams.get("p") || o.searchParams.get("text") || o.searchParams.get("wd") || o.searchParams.get("search_query") || "";
      if (q) return { type: "search", query: q, engine: host };
      var path = (o.pathname || "/").toLowerCase();
      if (/^\/(webhp|search|index\.html|home|newtab|images|news|videos)?$/i.test(path) || /^\/search\//.test(path)) return { type: "start", engine: host };
    } catch (e) {}
    return null;
  }
  function youtubeInfo(u) {
    try {
      var o = new URL(u), host = o.hostname.toLowerCase();
      if (!/(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com)$/i.test(host)) return null;
      var v = o.searchParams.get("v") || "";
      var m = o.pathname.match(/^\/(?:shorts|embed|live|v)\/([A-Za-z0-9_-]{11})/);
      if (!v && m) v = m[1];
      if (host === "youtu.be") { var p = o.pathname.replace(/^\//, "").split("/")[0]; if (/^[A-Za-z0-9_-]{11}$/.test(p)) v = p; }
      if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return { video: v, url: "https://www.youtube.com/watch?v=" + v };
      var q = o.searchParams.get("search_query") || o.searchParams.get("q") || "";
      if (q) return { search: q };
      if (o.pathname === "/" || o.pathname === "") return { home: true };
    } catch (e) {}
    return null;
  }
  var APP_HOSTS = /(^|\.)(accounts\.google\.com|mail\.google\.com|drive\.google\.com|docs\.google\.com|calendar\.google\.com|photos\.google\.com|classroom\.google\.com|meet\.google\.com|discord\.com|discord\.gg|instagram\.com|facebook\.com|messenger\.com|tiktok\.com|snapchat\.com|netflix\.com|spotify\.com|twitch\.tv|x\.com|twitter\.com|reddit\.com|roblox\.com|whatsapp\.com|telegram\.org|paypal\.com|ebay\.com|amazon\.[a-z.]+|outlook\.live\.com|outlook\.office\.com|office\.com|microsoft\.com|apple\.com|icloud\.com|canva\.com|notion\.so|chatgpt\.com|openai\.com|gemini\.google\.com)$/i;
  function entryFor(input) {
    var s = String(input == null ? "" : input).replace(/^\s+|\s+$/g, "");
    if (!s || ABOUT_RE.test(s)) return { type: "start" };
    var u = urlFromInput(s);
    if (u) {
      if (isBlockedUrl(u)) return { type: "blocked", input: u, url: u };
      var yt = youtubeInfo(u);
      if (yt) {
        if (yt.video) return { type: "video", url: yt.url, video: yt.video, input: u };
        if (yt.search) return { type: "search", query: "site:youtube.com " + yt.search, engine: "youtube.com" };
        return { type: "start", engine: "youtube.com" };
      }
      var se = searchEngineInfo(u);
      if (se) {
        if (se.type === "search") {
          var qu = urlFromInput(se.query);
          if (isAdultText(se.query) || (qu && isBlockedUrl(qu))) return { type: "blocked", input: se.query };
        }
        return se;
      }
      return { type: "page", url: u };
    }
    if (isAdultText(s)) return { type: "blocked", input: s };
    return { type: "search", query: s };
  }

  /* ------------------------------------------------------------ history */
  function updateNav() {
    if (backBtn) { backBtn.disabled = at <= 0; backBtn.className = "btn ghost small" + (at <= 0 ? " off" : ""); }
    if (fwdBtn) { fwdBtn.disabled = at >= stack.length - 1; fwdBtn.className = "btn ghost small" + (at >= stack.length - 1 ? " off" : ""); }
    if (lockEl) lockEl.textContent = currentUrl ? "🔒" : "🔎";
    if (openEl) {
      if (openUrl) { openEl.href = openUrl; openEl.className = "btn ghost small"; openEl.removeAttribute("tabindex"); openEl.setAttribute("aria-disabled", "false"); }
      else { openEl.href = "#"; openEl.className = "btn ghost small off"; openEl.setAttribute("tabindex", "-1"); openEl.setAttribute("aria-disabled", "true"); }
    }
  }
  function pushEntry(e) {
    stack = stack.slice(0, at + 1);
    stack.push(e);
    if (stack.length > 80) stack.shift();
    at = stack.length - 1;
    updateNav();
  }

  /* ------------------------------------------------------------ rendering */
  function setStatus(t) { if (statusEl) statusEl.textContent = t || ""; }
  function showToast(msg, ms) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.className = "web-toast";
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { if (toastEl) toastEl.className = "web-toast hidden"; }, ms || 3200);
  }
  function renderLoading(msg) {
    currentTitle = msg;
    openUrl = "";
    docEl.innerHTML = '<div class="web-loading"><div class="web-spinner" aria-hidden="true"></div><p>' + esc(msg) + "</p></div>";
  }
  function renderStart() {
    var h = '<div class="web-start">' +
      '<div class="web-logo"><span aria-hidden="true">🧭</span> <b>Browse</b></div>' +
      '<p class="web-tag">Search and read the web inside the hub. Pages open as clean text. Google, Bing and YouTube addresses run inside the hub too. Adult sites are blocked.</p>' +
      '<form id="webStartForm" class="web-startform" autocomplete="off">' +
        '<input id="webStartInput" type="text" inputmode="search" enterkeyhint="search" placeholder="Search the web" aria-label="Search the web" autocomplete="off" spellcheck="false">' +
        '<button class="btn" type="submit">Search</button>' +
      "</form>" +
      '<div class="web-quick">' +
        '<button type="button" data-url="https://en.wikipedia.org/wiki/Main_Page">Wikipedia</button>' +
        '<button type="button" data-url="https://simple.wikipedia.org/wiki/Main_Page">Simple Wikipedia</button>' +
        '<button type="button" data-url="https://www.nasa.gov/">NASA</button>' +
        '<button type="button" data-url="https://www.bbc.com/news">BBC News</button>' +
        '<button type="button" data-url="https://www.khanacademy.org/">Khan Academy</button>' +
        '<button type="button" data-url="https://www.nationalgeographic.com/">National Geographic</button>' +
        '<button type="button" data-url="https://developer.mozilla.org/">MDN Web Docs</button>' +
        '<button type="button" data-url="https://www.britannica.com/">Britannica</button>' +
        '<button type="button" data-url="https://www.gutenberg.org/">Project Gutenberg</button>' +
        '<button type="button" data-url="https://www.espn.com/">ESPN</button>' +
        '<button type="button" data-url="https://github.com/">GitHub</button>' +
        '<button type="button" data-url="https://www.openstreetmap.org/">OpenStreetMap</button>' +
      "</div>" +
      '<div class="web-startrow"><button type="button" class="btn ghost small" data-web-action="cloak">Open the hub in an about:blank tab</button></div>' +
      '<p class="web-tip">Type <code>about:blank</code> to return to this page. Try <code>google.com</code> or <code>youtube.com</code>. <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>B</kbd> opens or closes the browser. <kbd>Esc</kbd> closes it.</p>' +
      "</div>";
    docEl.innerHTML = h;
    var si = document.getElementById("webStartInput");
    if (si) si.addEventListener("keydown", function (e) { if (e.key === "Escape") e.stopPropagation(); });
    var sf = document.getElementById("webStartForm");
    if (sf) sf.addEventListener("submit", function (e) {
      e.preventDefault();
      navigate(si ? si.value : "");
    });
  }
  function renderResults(q, list, source) {
    var h = '<div class="web-results"><div class="web-reshead"><h1>Results for “' + esc(q) + '”</h1>' +
      '<p class="muted">' + esc(source || "") + " · adult results are hidden</p></div>";
    if (!list.length) {
      h += '<div class="web-empty"><p>No results found. Check the spelling or try fewer words.</p>' +
        '<button type="button" class="btn ghost small" data-url="https://en.wikipedia.org/w/index.php?search=' + esc(encodeURIComponent(q)) + '">Search Wikipedia for “' + esc(q) + '”</button></div>';
    }
    for (var i = 0; i < list.length; i++) {
      var x = list[i];
      h += '<div class="web-result"><a class="web-rtitle" href="' + esc(x.url) + '" data-web-link="1" rel="noopener noreferrer">' + esc(x.title) + "</a>" +
        '<div class="web-rsite">' + esc(x.site || hostOf(x.url)) + "</div>" +
        (x.snippet ? '<p class="web-rsnip">' + esc(x.snippet) + "</p>" : "") + "</div>";
    }
    h += "</div>";
    docEl.innerHTML = h;
    docEl.scrollTop = 0;
  }
  function renderPage(page, url) {
    var host = hostOf(url);
    var h = '<article class="web-article"><div class="web-article-head">' +
      '<div class="web-crumb">' + esc(host) + (page.published ? " · " + esc(page.published.replace(/T.*$/, "")) : "") + "</div>" +
      "<h1>" + esc(page.title || host) + "</h1>" +
      '<div class="web-article-actions">' +
      '<a class="btn ghost small" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">Open in new tab ↗</a>' +
      '<button type="button" class="btn ghost small" data-web-action="copyurl">Copy address</button>' +
      '<button type="button" class="btn ghost small" data-web-action="retry">Reload</button>' +
      "</div></div>" +
      (page.note ? '<div class="web-notice">' + esc(page.note) + "</div>" : "") +
      (page.html || '<p class="muted">This page has no readable text.</p>') + "</article>";
    docEl.innerHTML = h;
    docEl.scrollTop = 0;
  }
  function renderVideo(entry) {
    var h = '<article class="web-article"><div class="web-article-head">' +
      '<div class="web-crumb">youtube.com · video</div><h1>YouTube video</h1>' +
      '<div class="web-article-actions"><a class="btn ghost small" href="' + esc(entry.url) + '" target="_blank" rel="noopener noreferrer">Open on YouTube ↗</a>' +
      '<button type="button" class="btn ghost small" data-web-action="copyurl">Copy address</button></div></div>' +
      '<div class="web-embedwrap"><iframe class="web-embed" src="https://www.youtube-nocookie.com/embed/' + esc(entry.video) + '?rel=0" title="YouTube video player" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe></div>' +
      '<p class="muted web-embednote">If the player stays blank, open the video on YouTube.</p></article>';
    docEl.innerHTML = h;
    docEl.scrollTop = 0;
  }
  function renderBlocked(what) {
    docEl.className = "web-doc";
    docEl.innerHTML = '<div class="web-block"><div class="web-blockmark" aria-hidden="true">⛔</div><h1>Blocked</h1>' +
      "<p>Adult content is not allowed in this browser. Search for something else or open another site.</p>" +
      '<p class="muted">' + esc(clip(what, 140)) + "</p>" +
      '<button type="button" class="btn small" data-web-action="home">Back to the start page</button></div>';
    docEl.scrollTop = 0;
    setStatus("Blocked · adult content filter");
    currentUrl = ""; currentTitle = "Blocked"; openUrl = "";
    updateNav();
  }
  function renderError(url, msg) {
    var safe = safeUrl(url) || "";
    var host = hostOf(safe);
    var app = host && APP_HOSTS.test(host);
    var head = app ? "Open " + host + " in a new tab" : "Page did not open";
    var text = app ? host + " needs scripts or a sign-in, so it cannot run inside the hub reader. You can still open it in a new tab." : msg;
    var openLink = safe ? '<a class="btn small" href="' + esc(safe) + '" target="_blank" rel="noopener noreferrer">Open in a new tab ↗</a>' : "";
    docEl.innerHTML = '<div class="web-block"><div class="web-blockmark" aria-hidden="true">⚠️</div><h1>' + esc(head) + "</h1>" +
      "<p>" + esc(text) + "</p><p class=\"muted\">" + esc(url) + "</p>" +
      '<div class="web-errbtns"><button type="button" class="btn ghost small" data-web-action="retry">Try again</button>' + openLink +
      '<button type="button" class="btn ghost small" data-web-action="home">Start page</button></div>' +
      '<p class="web-tip">The hub browser reads pages as text and never shows a Chrome error page. Use <b>Open ↗</b> for sites that need a full browser tab.</p></div>';
    docEl.scrollTop = 0;
    setStatus((app ? "Needs a full tab · " : "Page did not open · ") + host);
    currentUrl = ""; currentTitle = head; openUrl = safe;
    updateNav();
  }

  /* ------------------------------------------------------------ actions */
  function loadReader(entry) {
    var my = ++seq;
    currentUrl = ""; currentTitle = "";
    renderLoading("Reading " + hostOf(entry.url) + "…");
    setStatus("Loading " + hostOf(entry.url) + "…");
    urlEl.value = entry.url;
    updateNav();
    fetchPage(entry.url, function (st) { if (my === seq) setStatus(st); }, function (err, page) {
      if (my !== seq) return;
      if (err || !page) {
        renderError(entry.url, err || "This site could not be reached. Try again in a moment, or open it in a new tab.");
        return;
      }
      currentUrl = page.url || entry.url;
      currentTitle = page.title || hostOf(currentUrl);
      entry.title = currentTitle;
      urlEl.value = currentUrl;
      openUrl = currentUrl;
      renderPage(page, currentUrl);
      setStatus("Reader view · " + hostOf(currentUrl) + " · adult sites are blocked");
      updateNav();
    });
  }
  function run(entry) {
    if (!entry) return;
    if (entry.type === "start") {
      seq++;
      renderStart();
      urlEl.value = "about:blank";
      currentUrl = ""; currentTitle = "Start"; openUrl = "";
      setStatus(entry.engine ? entry.engine + " runs as the hub search · start page" : "about:blank · start page");
      if (entry.engine) showToast(entry.engine + " search runs inside the hub.", 2800);
      updateNav();
      return;
    }
    if (entry.type === "blocked") {
      seq++;
      urlEl.value = entry.input || "";
      renderBlocked(entry.input || "");
      return;
    }
    if (entry.type === "video") {
      seq++;
      currentUrl = entry.url; currentTitle = "YouTube video"; openUrl = entry.url;
      urlEl.value = entry.url;
      renderVideo(entry);
      setStatus("Video · youtube.com · adult sites are blocked");
      updateNav();
      return;
    }
    if (entry.type === "search") {
      var my = ++seq;
      currentUrl = ""; currentTitle = "Search: " + entry.query;
      openUrl = "https://duckduckgo.com/?q=" + encodeURIComponent(entry.query);
      urlEl.value = entry.query;
      renderLoading("Searching for “" + clip(entry.query, 80) + "”…");
      setStatus(entry.engine ? "Searching with the hub search (" + entry.engine + ")…" : "Searching…");
      updateNav();
      doSearch(entry.query, function (err, list, source) {
        if (my !== seq) return;
        renderResults(entry.query, list, source);
        setStatus(list.length ? "Search results · " + source + " · adult results are hidden" : "No results");
        updateNav();
      });
      return;
    }
    if (entry.type === "page") {
      loadReader(entry);
      return;
    }
  }
  function navigate(input, opts) {
    opts = opts || {};
    var e = entryFor(input);
    if (e.type === "page" && opts.fromLink) e.url = e.url.replace(/#.*$/, "");
    if (opts.push !== false) pushEntry(e);
    run(e);
  }
  function back() { if (at > 0) { at--; updateNav(); run(stack[at]); } }
  function fwd() { if (at < stack.length - 1) { at++; updateNav(); run(stack[at]); } }
  function reload() { if (stack[at]) run(stack[at]); }

  /* ------------------------------------------------------------ about:blank tab */
  function hubBase() {
    if (window.__hubBase) return window.__hubBase;
    var u = location.href.split("#")[0].split("?")[0];
    if (!/index\.html?$/i.test(u)) u = u.replace(/\/?$/, "/") + "index.html";
    return u;
  }
  /* Write the hub into the about:blank tab. document.write() would replace the
     tab address with the hub address, so the parsed nodes are copied in and the
     scripts are added again as live script elements. The address stays about:blank. */
  function writeCloaked(win, html, base) {
    var slug = window.__hubGame || "";
    var dir = base.replace(/index\.html?$/i, "");
    html = html.replace(/<base\b[^>]*>/gi, "");
    html = html.replace(/<head([^>]*)>/i, "<head$1><base href=\"" + esc(dir) + "\">");
    var parsed = null;
    try { parsed = new DOMParser().parseFromString(html, "text/html"); } catch (e) {}
    if (!parsed) { try { win.location.href = base; } catch (e2) {} return; }
    var doc = win.document;
    try { win.__hubBase = base; win.__cloakStart = slug ? { slug: slug } : null; } catch (e) {}
    var scripts = [], live = parsed.querySelectorAll("script"), i;
    for (i = 0; i < live.length; i++) scripts.push({ src: live[i].getAttribute("src"), text: live[i].textContent });
    for (i = live.length - 1; i >= 0; i--) { if (live[i].parentNode) live[i].parentNode.removeChild(live[i]); }
    doc.documentElement.innerHTML = parsed.documentElement.innerHTML;
    for (i = 0; i < scripts.length; i++) {
      var el = doc.createElement("script");
      if (scripts[i].src) { el.src = scripts[i].src; el.async = false; }
      else el.textContent = scripts[i].text;
      (doc.head || doc.documentElement).appendChild(el);
    }
    try { doc.title = parsed.title || doc.title || "Unblocked Arcade"; } catch (e) {}
  }
  function openCloaked() {
    var win = null;
    try { win = window.open("about:blank", "_blank"); } catch (e) {}
    if (!win) {
      showToast("Your browser blocked the new tab. Allow pop-ups for this site, then tap about:blank again.", 5200);
      setStatus("New tab blocked by the browser · allow pop-ups and try again");
      return false;
    }
    try {
      win.document.title = "about:blank";
      win.document.body.style.cssText = "background:#080b13;color:#e9eefb;font:16px system-ui;padding:24px";
      win.document.body.textContent = "Opening…";
    } catch (e) {}
    var base = hubBase();
    showToast("Opened the hub in an about:blank tab.", 3200);
    request(base, 15000, function (err, html) {
      if (err || !html) {
        try { win.document.body.textContent = "The hub could not be loaded. Check the connection and try again."; } catch (e) {}
        return;
      }
      writeCloaked(win, html, base);
    });
    setStatus("Opened an about:blank tab with the hub");
    return true;
  }

  /* ------------------------------------------------------------ open / close */
  function gameMutePref() {
    try { return JSON.parse(localStorage.getItem("ug.mute") || "false") === true; } catch (e) { return false; }
  }
  function setGameMuted(hide) {
    try {
      var fr = document.getElementById("frame");
      var w = fr && fr.contentWindow;
      if (!w) return;
      var want = hide ? true : gameMutePref();
      if (w.__arcadeAudio && typeof w.__arcadeAudio.setMuted === "function") w.__arcadeAudio.setMuted(want);
      else w.postMessage({ arcadeMute: want }, "*");
    } catch (e) {}
  }
  function openBrowser(focus) {
    if (opened) { if (focus !== false) { try { urlEl.focus(); urlEl.select(); } catch (e) {} } return; }
    opened = true;
    web.className = "web";
    web.setAttribute("aria-hidden", "false");
    document.body.classList.add("web-open");
    document.body.style.overflow = "hidden";
    setGameMuted(true);
    if (at < 0) { stack = [{ type: "start" }]; at = 0; }
    run(stack[at]);
    if (focus !== false) setTimeout(function () { try { urlEl.focus(); urlEl.select(); } catch (e) {} }, 40);
  }
  function closeBrowser() {
    if (!opened) return;
    opened = false;
    web.className = "web hidden";
    web.setAttribute("aria-hidden", "true");
    document.body.classList.remove("web-open");
    document.body.style.overflow = "";
    setGameMuted(false);
  }
  window.__hiddenBrowser = {
    open: openBrowser,
    close: closeBrowser,
    navigate: navigate,
    back: back,
    forward: fwd,
    reload: reload,
    search: function (q) { navigate(q); },
    openCloaked: openCloaked,
    isBlockedUrl: isBlockedUrl,
    isBlockedQuery: isAdultText,
    getState: function () {
      return {
        opened: opened, at: at, depth: stack.length,
        url: currentUrl, title: currentTitle, input: urlEl ? urlEl.value : "",
        openUrl: openUrl,
        status: statusEl ? statusEl.textContent : "",
        entry: stack[at] ? { type: stack[at].type, url: stack[at].url || "", query: stack[at].query || "", video: stack[at].video || "" } : null
      };
    }
  };

  /* ------------------------------------------------------------ events */
  if (formEl) formEl.addEventListener("submit", function (e) {
    e.preventDefault();
    var v = urlEl.value;
    if (!v.trim()) { navigate(""); return; }
    navigate(v);
    urlEl.blur();
  });
  if (urlEl) urlEl.addEventListener("focus", function () { try { urlEl.select(); } catch (e) {} });
  document.getElementById("webClose").addEventListener("click", closeBrowser);
  document.getElementById("webReload").addEventListener("click", reload);
  document.getElementById("webHome").addEventListener("click", function () { navigate("", { push: true }); });
  backBtn.addEventListener("click", back);
  fwdBtn.addEventListener("click", fwd);
  if (openEl) openEl.addEventListener("click", function (e) { if (!openUrl) { e.preventDefault(); return; } });
  document.getElementById("webBlank").addEventListener("click", function () { openCloaked(); });
  if (dotBtn) dotBtn.addEventListener("click", function (e) { e.preventDefault(); openBrowser(true); });
  if (dotBtn2) dotBtn2.addEventListener("click", function (e) { e.preventDefault(); openBrowser(true); });

  docEl.addEventListener("click", function (e) {
    var t = e.target;
    while (t && t !== docEl) {
      if (t.getAttribute) {
        var act = t.getAttribute("data-web-action");
        if (act) {
          e.preventDefault();
          if (act === "cloak") openCloaked();
          else if (act === "retry") reload();
          else if (act === "home") navigate("", { push: true });
          else if (act === "copyurl") {
            try {
              if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(currentUrl);
              showToast("Address copied · " + clip(currentUrl, 90), 2400);
            } catch (err) { setStatus(currentUrl); }
          }
          return;
        }
        var link = t.getAttribute("data-web-link") ? t : (t.getAttribute("data-url") ? t : null);
        if (link) {
          e.preventDefault();
          var u = link.getAttribute("data-url") || link.getAttribute("href") || "";
          if (/^https?:/i.test(u)) navigate(u, { fromLink: true });
          return;
        }
      }
      t = t.parentNode;
    }
  });

  document.addEventListener("keydown", function (e) {
    var key = e.key || "";
    var keyCode = e.keyCode || 0;
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && (key === "B" || key === "b" || keyCode === 66)) {
      e.preventDefault();
      if (opened) closeBrowser(); else openBrowser(true);
      return;
    }
    if (!opened) return;
    if (key === "Escape" || keyCode === 27) {
      e.preventDefault(); e.stopPropagation();
      closeBrowser();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && (key === "L" || key === "l" || keyCode === 76)) {
      e.preventDefault();
      try { urlEl.focus(); urlEl.select(); } catch (err) {}
      return;
    }
    if (e.altKey && (key === "ArrowLeft" || keyCode === 37)) { e.preventDefault(); back(); return; }
    if (e.altKey && (key === "ArrowRight" || keyCode === 39)) { e.preventDefault(); fwd(); return; }
  }, true);
})();
