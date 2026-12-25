/* QUISTORY: seven fun facts about Quincy history, earned by visiting seven particular photos or puzzles.
   Each fact is banked as one of seven diamonds on the Quincy House crest. Diamonds fill in the ORDER the facts are earned
   (the first fact earned fills the top-left diamond, the second the next one, and so on), whichever fact it is.

   WHEN A FACT IS EARNED the crest appears in the middle of the screen and the next diamond flips over, then the fact appears below it.
     1st fact   text above the crest: "You've unlocked your first Quistory fact!"
     2nd fact   text above the crest: "Here's a little more Quistory for you!"
     3rd to 6th no text
     7th fact   gold confetti shot from two cannons over the crest and "Congrats! You're a real Quistory buff now! All Quistory fun facts found!"
   One Close button folds the whole thing (crest, diamonds and fact) back into the Quistory tab, bottom left.
   The tab appears after the first fact. Opening it shows the crest; tapping a filled diamond shows that fact again.
   The number earned is available to the stats page as Quistory.count(); Quistory.opens() counts how often the player opened the bank themselves.

   TO EDIT: change FACTS (seven entries, numbered in the order of the checkpoints), the TEXT lines in TXT, and the small note under the crest in NOTE.
     title  short heading above the fact
     text   the fun fact
   For testing, type  Quistory.earn(1)  in the browser console (1 to 7), and  Quistory.reset()  to start over.
*/
(function () {
  var pending = (window.Quistory && window.Quistory._stub && window.Quistory._q) || [];   /* facts earned before this file finished loading */
  if (window.Quistory && !window.Quistory._stub) return;
  var FACTS = [
    { title: "The Declaration Scroll", text: "The Quincy House Sophomore Declaration of Concentration Scroll (QHSDCS) is a beloved tradition dating back to 2024, when a Resident Tutor (who also made this game) thought it would be a cute idea.", when: null },
    { title: "The Moby-Dick Read-a-thon", text: "The first ever Quincy House read-a-thon was held in the fall of 2026 where, for over 21 uninterrupted hours, over four dozen students and staffers gathered to read aloud Herman Melville\u2019s leviathan of a novel, \u201cMoby-Dick\u201d or \u201cThe Whale\u201d, depending on chowder, hard tack, \u2019Nochs, and grogg for sustenance. They finished ahead of schedule.", when: null },
    { title: "The bottle\u2019s passcode", text: "February 4th is Josiah Quincy III\u2019s birthday! Classic Aquarius move to use it for a passcode.", when: null },
    { title: "Josiah Quincy III", text: "This is a portrait of Josiah Quincy III, member of the U.S. House of Representatives, Mayor of Boston, and President of Harvard University and alum of Harvard college (Class of 1790, admitted to the bar in 1793). Boston\u2019s Quincy Market is named for him as is this House.", when: null },
    { title: "Anna\u2019s diary", text: "\u201cAnna Cabot Quincy Waterston\u201d (nee Anna Cabot Lowell Quincy) was a professional writer, philanthropist, and youngest daughter of Josiah Quincy III. She was a lifelong advocate and fundraiser for the Perkins Institution and Massachusetts School for the Blind. You can read her actual diary, originally written at the age of 17, and posthumously published under the title \u201cA Woman\u2019s Wit & Whimsy: The 1833 Diary of Anna Cabot Lowell Quincy.\u201d You can visit her grave along with the rest of the Quincy family in Mount Auburn Cemetery.", when: null },
    { title: "The Blodgett inscription", text: "John W. Blodgett was a lumberman. Perhaps that\u2019s why this room\u2014and inscription\u2014is paneled in wood?", when: null },
    { title: "The framed documents", text: "These are real historic documents, hand signed in ink by Josiah Quincy III himself. Visit them in the Quincy SCR!", when: null }
  ];
  var BONUS = { kasp: { title: "Bonus Quistory fact!", text: "Former Quincy House D-hall manager, Frank Kasprzyk, just retired after 35+ years of service to generations of students and alumni. We will miss you, Frank! Thank you for making our tables the heart of this home!" } };
  var TXT = {
    first: "You\u2019ve unlocked your first Quistory fact!",
    second: "Here\u2019s a little more Quistory for you!",
    last: "Congrats! You\u2019re a real Quistory buff now!<br>All Quistory fun facts found!"
  };
  var NOTE = "Quistory facts are just for fun! They may not help you unpuzzle this room, but the locations where you found them often will! And, in the end, it never hurts to brush up on your history\u2026especially if you want to improve your <em>rank</em>.";
  var KEY = "escapeQuistory1";   /* saved: { e: { "factNumber": timestamp }, opens: N } */
  var POS = [[100, 124], [160, 124], [220, 124], [100, 192], [160, 192], [220, 192], [160, 262]];   /* diamond centres on the crest */

  function TB() { return window.TileBank; }
  function test(c) { try { return !!(window.ClueTree && ClueTree.test(c)); } catch (e) { return false; } }
  function get() { try { var s = JSON.parse(localStorage.getItem(KEY)); if (s && s.e) return s; } catch (e) {} return { e: {} }; }
  function put(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  function count() { return Object.keys(get().e).length; }
  function hasB(k) { return !!(get().b || {})[k]; }
  function anyB() { return Object.keys(get().b || {}).length > 0; }
  function has(n) { return !!get().e[n]; }
  function order() { var e = get().e; return Object.keys(e).map(Number).sort(function (a, b) { return e[a] - e[b] || a - b; }); }   /* fact numbers, in the order earned */

  var tab, panel, ov = null, presenting = false, timers = [], conf = null;
  function later(f, ms) { var t = setTimeout(f, ms); timers.push(t); return t; }
  function clearTimers() { timers.forEach(clearTimeout); timers = []; }
  function css() {
    var c = document.createElement("style");
    c.textContent =
      "#qsTab{position:fixed;left:14px;bottom:14px;z-index:9000;display:none;align-items:center;gap:8px;background:linear-gradient(#2a1d14,#1b1410);color:#e9dcc3;border:1px solid #c9a45c;border-radius:3px;font:700 12px/1 Cinzel,Georgia,serif;letter-spacing:.14em;text-transform:uppercase;padding:9px 12px;cursor:pointer;box-shadow:0 6px 16px #000a}" +
      "#qsTab:hover{background:linear-gradient(#3a2a1c,#2a1d14)}#qsTab b{color:#f6dc92}#qsTab.glow{animation:qsG 3s ease-out}" +
      "@keyframes qsG{0%,55%{box-shadow:0 0 0 3px #f6d77a,0 0 30px 10px #f6d77acc}100%{box-shadow:0 6px 16px #000a}}" +
      "#qsPanel{position:fixed;left:14px;bottom:62px;z-index:9100;width:min(340px,calc(100vw - 28px));max-height:calc(100vh - 80px);overflow:auto;background:#1b1410f5;border:1px solid #c9a45c;border-radius:6px;padding:12px 14px 14px;color:#e9dcc3;font-family:Georgia,serif;text-align:center;box-shadow:0 10px 30px #000b,inset 0 0 0 4px #1b1410,inset 0 0 0 5px #c9a45c55}" +
      "#qsPanel.tbhide{display:none!important}#qsPanel .qh{display:flex;justify-content:space-between;align-items:center;font:700 13px Cinzel,Georgia,serif;letter-spacing:.14em;text-transform:uppercase;color:#c9a45c}" +
      "#qsPanel button.qx{background:none;border:1px solid #c9a45c;color:#c9a45c;font:inherit;font-size:11px;padding:3px 9px;border-radius:3px;cursor:pointer}" +
      "#qsPanel .qc{font:italic 14px Georgia,serif;opacity:.75;margin-top:6px}" +
      "#qsPanel .qn{font:italic 12.5px/1.45 Georgia,serif;color:#d9c9a3;opacity:.85;margin-top:9px;padding-top:9px;border-top:1px solid #c9a45c44}" +
      "#qsPanel svg,#qsShow svg{width:100%;height:auto;display:block;margin:6px auto 0}" +
      ".qd{cursor:pointer}.qd .hol{fill:#c9a45c14;stroke:#c9a45c;stroke-width:2.4;transform-box:fill-box;transform-origin:center}.qd .fil{stroke:#f6e3aa;stroke-width:1.6;transform-box:fill-box;transform-origin:center;transform:scaleX(0);filter:drop-shadow(0 0 5px #c9a45caa)}" +
      ".qd.got .hol{transform:scaleX(0)}.qd.got .fil{transform:scaleX(1)}" +
      ".qd.flip .hol{animation:qsH .45s ease-in forwards}.qd.flip .fil{animation:qsF .45s ease-out .45s both}" +
      "@keyframes qsH{from{transform:scaleX(1)}to{transform:scaleX(0)}}@keyframes qsF{from{transform:scaleX(0)}to{transform:scaleX(1)}}" +
      ".qd:hover .hol{fill:#c9a45c33}.qd:focus{outline:none}.qd:focus .hol,.qd:focus .fil{stroke:#fff1c2}" +
      "#qsShow{position:fixed;inset:0;z-index:9400;background:rgba(8,5,3,.78);display:flex;align-items:center;justify-content:center;transition:background .5s;font-family:Georgia,serif}" +
      "#qsShow .qsBox{width:min(500px,94vw);max-height:96vh;display:flex;flex-direction:column;align-items:center;text-align:center;padding:6px}" +
      "#qsShow .qsTop{min-height:0;font:italic 24px/1.3 Georgia,serif;color:#f6dc92;text-shadow:0 0 14px #c9a45c88,0 2px 0 #3a2410;margin-bottom:4px}" +
      "#qsShow .qsTop.big{font-size:23px}" +
      "#qsShow .qsSeal{width:min(250px,38vh);margin:0 auto}" +
      "#qsShow .qsLate{opacity:0;transition:opacity .6s ease;pointer-events:none}#qsShow .qsLate.on{opacity:1;pointer-events:auto}" +
      "#qsShow .qsFact{margin-top:10px;background:#1b1410f5;border:1px solid #c9a45c;border-radius:6px;padding:14px 18px 16px;color:#e9dcc3;box-shadow:0 10px 30px #000b,inset 0 0 0 4px #1b1410,inset 0 0 0 5px #c9a45c55;width:100%}" +
      "#qsShow .qsFt{font:700 13px Cinzel,Georgia,serif;letter-spacing:.14em;text-transform:uppercase;color:#c9a45c;margin-bottom:8px}" +
      "#qsShow .qsFx{font:17px/1.5 Georgia,serif}" +
      "#qsShow button.qsClose{margin-top:14px;background:none;border:1px solid #c9a45c;color:#f1dca0;font:700 12px Cinzel,Georgia,serif;letter-spacing:.14em;text-transform:uppercase;padding:9px 22px;border-radius:3px;cursor:pointer;background:linear-gradient(#2a1d14,#1b1410)}" +
      "#qsShow button.qsClose:hover{background:linear-gradient(#3a2a1c,#2a1d14)}" +
      "svg.bonus .qshield{animation:qsPulse 3.2s ease-in-out infinite}@keyframes qsPulse{0%,100%{filter:drop-shadow(0 0 3px #f6d77a66)}50%{filter:drop-shadow(0 0 12px #f6d77add)}}" +
      "svg.bonus .qsheen{animation:qsSweep 3.6s ease-in-out infinite}@keyframes qsSweep{0%{transform:translateX(-170px)}60%,100%{transform:translateX(380px)}}" +
      "svg .qsheen{pointer-events:none}svg:not(.bonus) .qsheen{display:none}svg.bonus .qshield{cursor:pointer}" +
      "#qsConf{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9450}";
    document.head.appendChild(c);
  }
  function crestSVG(id) {
    var d = POS.map(function (p, i) {
      var x = p[0], y = p[1], r = 27, pts = x + "," + (y - r) + " " + (x + r * .75) + "," + y + " " + x + "," + (y + r) + " " + (x - r * .75) + "," + y;
      return '<g class="qd" data-n="' + (i + 1) + '" tabindex="0" role="button" aria-label="Quistory diamond ' + (i + 1) + '"><polygon class="hol" points="' + pts + '"/><polygon class="fil" fill="url(#' + id + ')" points="' + pts + '"/></g>';
    }).join("");
    return '<svg viewBox="0 0 320 390" role="img" aria-label="Quistory crest"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1d98c"/><stop offset=".55" stop-color="#c9a24b"/><stop offset="1" stop-color="#8a6a26"/></linearGradient></defs>' +
      '<clipPath id="' + id + 'c"><path d="M40,30 H280 V200 Q280,320 160,362 Q40,320 40,200 Z"/></clipPath><linearGradient id="' + id + 's" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff1c2" stop-opacity="0"/><stop offset=".5" stop-color="#fff1c2" stop-opacity=".55"/><stop offset="1" stop-color="#fff1c2" stop-opacity="0"/></linearGradient><path class="qshield" d="M40,30 H280 V200 Q280,320 160,362 Q40,320 40,200 Z" fill="#25190f" stroke="#c9a45c" stroke-width="3"/><path d="M50,40 H270 V200 Q270,308 160,348 Q50,308 50,200 Z" fill="none" stroke="#c9a45c" stroke-width="1" opacity=".6"/>' +
      '<text x="160" y="74" text-anchor="middle" fill="#c9a45c" font-family="Cinzel,Georgia,serif" font-weight="700" font-size="19" letter-spacing="4">QUISTORY</text>' +
      '<path d="M96,84 H224" stroke="#c9a45c" stroke-width="1" opacity=".6"/>' + d +
      '<text x="160" y="312" text-anchor="middle" fill="#c9a45c" font-family="Cinzel,Georgia,serif" font-size="13" letter-spacing="5">FACTS</text><g clip-path="url(#' + id + 'c)"><g class="qsheen"><rect x="0" y="0" width="110" height="400" fill="url(#' + id + 's)" transform="skewX(-18)"/></g></g></svg>';
  }
  function build() {
    css();
    tab = document.createElement("button"); tab.id = "qsTab"; tab.type = "button"; tab.setAttribute("aria-label", "Quistory");
    tab.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M12 2 20 12 12 22 4 12Z"/></svg><span>Quistory <b id="qsN">0</b>/7</span>';
    tab.onclick = function () { if (panel.classList.contains("tbhide")) { var s0 = get(); s0.opens = (s0.opens || 0) + 1; put(s0); open(); } else close(); };   /* each time the player opens the fact bank themselves counts toward their rank */
    document.body.appendChild(tab);
    panel = document.createElement("div"); panel.id = "qsPanel"; panel.className = "tbhide"; panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", "Quistory: the Quincy House crest");
    panel.innerHTML = '<div class="qh"><span>Quistory Fun Facts</span><button class="qx" type="button">Close</button></div>' + crestSVG("qsGoldP") + '<div class="qc"></div><div class="qn"></div>';
    panel.querySelector(".qn").innerHTML = NOTE;
    panel.querySelector(".qx").onclick = close; document.body.appendChild(panel);
    [].forEach.call(panel.querySelectorAll(".qd"), function (g) {
      var n = +g.getAttribute("data-n"), f = function () { tap(n); };
      g.addEventListener("click", f); g.addEventListener("keydown", function (e) { if (e.key == "Enter" || e.key == " ") { e.preventDefault(); f(); } });
    });
    var sh = panel.querySelector(".qshield"); if (sh) sh.addEventListener("click", function () { if (anyB() && TB() && TB().ask) TB().ask({ title: "Quistory \u2014 " + BONUS.kasp.title, text: BONUS.kasp.text, yes: "Thanks", no: "Close", equal: true }); });
    document.addEventListener("keydown", function (e) {
      if (e.key != "Escape") return;
      if (ov) collapse(); else if (!panel.classList.contains("tbhide")) close();
    });
    refresh(); setInterval(check, 1200); window.addEventListener("storage", refresh); window.addEventListener("pageshow", refresh);
  }
  function place() {   /* after the Notebook tab, and after the Knock tab when it is showing */
    var x = 14, nb = document.getElementById("nbTab"), as = document.getElementById("asTab");
    if (nb && nb.offsetWidth) x += nb.offsetWidth + 10;
    if (as && as.offsetWidth && as.style.display != "none") x += as.offsetWidth + 10;
    tab.style.left = panel.style.left = x + "px";
  }
  function refresh() {
    if (!tab) return;
    var n = count();
    tab.style.display = ((n || anyB()) && !presenting) ? "flex" : "none"; if ((n || anyB()) && !presenting) place();
    document.getElementById("qsN").textContent = n;
    [].forEach.call(panel.querySelectorAll(".qd"), function (g) { g.classList.toggle("got", +g.getAttribute("data-n") <= n); });
    panel.querySelector(".qc").textContent = n + " of 7 earned";
    [].forEach.call(document.querySelectorAll("#qsPanel svg"), function (v) { v.classList.toggle("bonus", anyB()); });
  }
  function open() { place(); panel.classList.remove("tbhide"); refresh(); }
  function close() { panel.classList.add("tbhide"); }
  function showFact(n, fresh) {   /* reviewing a fact from the bank */
    var f = FACTS[n - 1]; if (!f || !TB() || !TB().ask) return;
    TB().ask({ title: "Quistory \u2014 " + f.title, text: f.text, yes: "Thanks", no: "Close", equal: true });
  }
  function tap(slot) { var f = order()[slot - 1]; if (f) showFact(f, false); else TB() && TB().ask && TB().ask({ title: "Quistory", text: "Not earned yet. Keep exploring the room\u2026", yes: "OK", no: "Close", equal: true }); }

  /* ---- the crest that appears in the middle of the screen when a fact is earned ---- */
  function present(slot, n) {
    presenting = true; clearTimers(); stopConf(); close(); refresh();
    if (!ov) {
      ov = document.createElement("div"); ov.id = "qsShow"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "Quistory fun fact");
      ov.innerHTML = '<div class="qsBox"><div class="qsTop"></div><div class="qsSeal"></div><div class="qsFact qsLate"><div class="qsFt"></div><div class="qsFx"></div></div><button type="button" class="qsClose qsLate">Close</button></div>';
      ov.querySelector(".qsClose").onclick = collapse; document.body.appendChild(ov);
    }
    ov.style.background = "rgba(8,5,3,.78)";
    var top = ov.querySelector(".qsTop"), f = (n == "kasp") ? BONUS.kasp : FACTS[n - 1];
    top.innerHTML = n == "kasp" ? "" : slot == 1 ? TXT.first : slot == 2 ? TXT.second : slot == 7 ? TXT.last : "";
    top.className = "qsTop" + (slot == 7 ? " big" : "");
    ov.querySelector(".qsSeal").innerHTML = crestSVG("qsGoldO");
    var gs = ov.querySelectorAll(".qd");
    [].forEach.call(gs, function (g) { var k = +g.getAttribute("data-n"); if (n == "kasp" ? k <= count() : k < slot) g.classList.add("got"); g.style.cursor = "default"; });
    ov.querySelector(".qsSeal svg").classList.toggle("bonus", n == "kasp");
    ov.querySelector(".qsFt").textContent = f.title; ov.querySelector(".qsFx").textContent = f.text;
    var late = ov.querySelectorAll(".qsLate"); [].forEach.call(late, function (e) { e.classList.remove("on"); });
    var g = n == "kasp" ? null : gs[slot - 1];
    later(function () { if (g) { g.classList.add("flip"); } }, 500);
    later(function () { if (g) { g.classList.remove("flip"); g.classList.add("got"); } }, 1450);
    if (slot == 7 && n != "kasp") later(function () { fire(); }, 1100);
    later(function () { [].forEach.call(late, function (e) { e.classList.add("on"); }); try { ov.querySelector(".qsClose").focus({ preventScroll: true }); } catch (e) {} }, (slot == 7 && n != "kasp") ? 1900 : 1500);
  }
  function collapse() {   /* one button folds the crest, the diamonds and the fact back into the Quistory tab */
    if (!ov) return;
    clearTimers(); stopConf(); presenting = false; refresh();
    var box = ov.querySelector(".qsBox"), o = ov;
    var r = box.getBoundingClientRect(), t = tab.getBoundingClientRect(), dx = t.left + t.width / 2 - (r.left + r.width / 2), dy = t.top + t.height / 2 - (r.top + r.height / 2);
    ov = null; o.style.background = "rgba(8,5,3,0)"; o.style.pointerEvents = "none";
    var done = function () { o.remove(); if (tab) { tab.classList.remove("glow"); void tab.offsetWidth; tab.classList.add("glow"); } if (TEST) setTimeout(testNext, 500); };
    if (box.animate) { var a = box.animate([{ transform: "translate(0,0) scale(1)", opacity: 1 }, { transform: "translate(" + dx + "px," + dy + "px) scale(.06)", opacity: .15 }], { duration: 650, easing: "cubic-bezier(.5,0,.8,.4)", fill: "forwards" }); a.onfinish = done; } else done();
  }

  /* ---- gold confetti, shot from two cannons over the crest ---- */
  function stopConf() { if (conf) { cancelAnimationFrame(conf.raf); conf.c.remove(); conf = null; } }
  function fire() {
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    stopConf();
    var c = document.createElement("canvas"); c.id = "qsConf"; var W = c.width = innerWidth, H = c.height = innerHeight; document.body.appendChild(c);
    var x = c.getContext("2d"), P = [], cols = ["#f6d77a", "#e0b84a", "#c9a24b", "#fff1c2", "#b8892b", "#f1c84b"], T0 = performance.now(), last = T0, volleys = [0, 280, 560, 900];
    conf = { c: c, raf: 0 };
    function shoot(left) {
      var ox = left ? W * .03 : W * .97, oy = H * .94, base = left ? -62 : -118;   /* degrees; up and toward the middle */
      for (var i = 0; i < 70; i++) {
        var a = (base + (Math.random() - .5) * 38) * Math.PI / 180, sp = (.55 + Math.random() * .5) * Math.min(1500, H * 1.55);
        P.push({ x: ox, y: oy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, w: 6 + Math.random() * 7, h: 3 + Math.random() * 4, r: Math.random() * 6.28, vr: (Math.random() - .5) * 14, f: Math.random() * 6.28, col: cols[(Math.random() * cols.length) | 0] });
      }
    }
    var fired = [];
    function cannon(left, k) {
      x.save(); x.translate(left ? W * .03 : W * .97, H * .94); x.rotate((left ? -62 : -118) * Math.PI / 180 + (left ? 0 : 0)); x.globalAlpha = k;
      x.fillStyle = "#5a3d0c"; x.strokeStyle = "#f6dc92"; x.lineWidth = 2; x.beginPath(); x.roundRect ? x.roundRect(-8, -15, 64, 30, 8) : x.rect(-8, -15, 64, 30); x.fill(); x.stroke();
      x.fillStyle = "#c9a24b"; x.fillRect(44, -18, 10, 36); x.restore();
    }
    (function step(now) {
      var dt = Math.min(.04, (now - last) / 1000); last = now; var t = now - T0;
      x.clearRect(0, 0, W, H);
      volleys.forEach(function (v, i) { if (!fired[i] && t >= v) { fired[i] = 1; shoot(true); shoot(false); } });
      if (t < 1700) { var k = t > 1200 ? 1 - (t - 1200) / 500 : 1; cannon(true, k); cannon(false, k); }
      P.forEach(function (p) { p.vy += 900 * dt; p.vx *= (1 - .9 * dt); p.vy *= (1 - .5 * dt); p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; p.f += 9 * dt; });
      P.forEach(function (p) { x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.scale(1, Math.cos(p.f)); x.fillStyle = p.col; x.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); x.restore(); });
      P = P.filter(function (p) { return p.y < H + 40; });
      if (conf && (t < 1200 || P.length)) conf.raf = requestAnimationFrame(step); else stopConf();
    })(T0);
  }

  function earn(n) {
    n = +n; if (!FACTS[n - 1] || has(n)) return false;
    var s = get(); s.e[n] = Date.now(); put(s);
    present(count(), n); return true;
  }
  function bonus(k) {
    if (!BONUS[k] || hasB(k)) return false;
    var s = get(); s.b = s.b || {}; s.b[k] = Date.now(); put(s);
    present(0, k); return true;
  }
  function check() { refresh(); FACTS.forEach(function (f, i) { if (f.when && f.when.length && !has(i + 1) && f.when.every(test)) earn(i + 1); }); }

  window.Quistory = { facts: FACTS, earn: earn, bonus: bonus, hasBonus: hasB, opens: function () { return get().opens || 0; }, count: count, has: has, bonusCount: function () { return Object.keys(get().b || {}).length; }, open: function () { if (panel) open(); }, state: get,
    reset: function () { try { localStorage.removeItem(KEY); } catch (e) {} if (ov) { ov.remove(); ov = null; } presenting = false; stopConf(); refresh(); } };
  /* TEST RUN: type Quistory.test() in the console. It clears the Quistory bank, then shows all seven facts one after the other,
     moving to the next each time you press Close, and clears the bank again at the end so the game is left untouched. */
  var TEST = null;
  function testNext() { if (!TEST) return; TEST.n++; if (TEST.n > 7) { TEST = null; setTimeout(function () { window.Quistory.reset(); }, 700); return; } earn(TEST.n); }
  function test7() { window.Quistory.reset(); TEST = { n: 0 }; setTimeout(testNext, 600); }
  window.Quistory.test = test7;
  function boot() { build(); pending.forEach(function (n) { if (typeof n == "string" && BONUS[n]) bonus(n); else earn(n); }); }
  if (document.body) boot(); else document.addEventListener("DOMContentLoaded", boot);
})();
