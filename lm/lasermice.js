/* LASER MICE: what happens when a player gives up.
   The six laser mice fly in over the main room picture from every direction, a huge red "AHHHH!!! LASER MICE!!!!" shakes in the middle,
   more and more mice flood the room, then a red skull flies out of the centre and settles. "You have died of Laser Mice." appears under it,
   and the page dissolves to the credits (which have the "Your stats" link).

   LaserMice.ask()   asks "Give up?" and, on yes, runs the whole thing (this is what the "I give up" buttons call)
   LaserMice.run()   runs it straight away (goes to the main room first if the player is somewhere else)
   LaserMice.test()  runs it over the current page as a rehearsal: no game flags, no trip to the credits.

   TO EDIT: TXT holds the words, TIMING the lengths (milliseconds), FACE which way each sticker faces (1 = right, -1 = left), MICE how many flights in all. */
(function () {
  if (window.LaserMice) return;
  var cs = document.currentScript, BASE = cs && cs.src ? cs.src.replace(/lm\/lasermice\.js(\?.*)?$/, "") : "";
  var TXT = { shout: "AHHHH!!! LASER MICE!!!!", dead: "You have died. Of Laser Mice.", ask: "Are you sure you want to give up? Josiah Quincy III\u2019s laser mice have been waiting for this\u2026" };
  var TIMING = { flood: 9000, skullIn: 1300, deadText: 900, hold: 3800, dissolve: 1600 };
  var FACE = [1, 1, 1, 1, -1, 1, -1];   /* mouse1.webp ... mouse7.webp */
  var MICE = 400, MAXLIVE = 120;
  var running = false, test = false, stage, spawnT, timers = [], sfx = null;

  function later(f, ms) { var t = setTimeout(f, ms); timers.push(t); return t; }
  function reduced() { return window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches; }
  function onRoot() { try { var a = new URL(BASE + "index.html", location.href).pathname; return location.pathname === a || location.pathname === a.replace(/index\.html$/, ""); } catch (e) { return false; } }
  function setEnd() {
    try { if (window.TileBank && TileBank.setFlag) TileBank.setFlag("diedByMice", true); } catch (e) {}
    try { localStorage.setItem("escapeEnd1", JSON.stringify({ type: "mice", t: Date.now() })); } catch (e) {}
  }
  function css() {
    if (document.getElementById("lmCss")) return;
    var c = document.createElement("style"); c.id = "lmCss";
    c.textContent =
      "#lmStage{position:fixed;inset:0;z-index:100000;overflow:hidden;background:rgba(40,0,0,0);cursor:default;animation:lmBg 1.2s ease-out forwards}" +
      "@keyframes lmBg{to{background:rgba(40,0,0,.28)}}" +
      "#lmStage .lmFlash{position:absolute;inset:0;background:radial-gradient(ellipse at center,rgba(255,30,30,0) 30%,rgba(255,20,20,.45) 100%);animation:lmPulse .5s ease-in-out infinite alternate;pointer-events:none}" +
      "@keyframes lmPulse{from{opacity:.25}to{opacity:1}}" +
      "#lmStage .lmMice{position:absolute;inset:0;pointer-events:none;z-index:1}#lmStage .lmMiceF{z-index:7}" +
      "#lmStage .lmM{position:absolute;left:0;top:0;will-change:transform;filter:drop-shadow(0 8px 10px rgba(0,0,0,.55))}" +
      "#lmStage .lmM img{display:block;width:100%;height:auto}" +
      "#lmStage .lmShout{position:absolute;left:50%;top:46%;transform:translate(-50%,-50%);width:92vw;text-align:center;font:italic 400 clamp(40px,10vw,140px)/1.05 'IM Fell English','Iowan Old Style',Georgia,serif;letter-spacing:.01em;color:#ff1a1a;text-shadow:0 0 18px #ff0000,0 0 46px #b00000,4px 4px 0 #2a0000,-3px -3px 0 #2a0000,3px -3px 0 #2a0000,-3px 3px 0 #2a0000;-webkit-text-stroke:1px #3a0000;opacity:0;pointer-events:none;z-index:5}" +
      "#lmStage .lmShout.on{animation:lmPop .45s cubic-bezier(.2,1.6,.4,1) forwards,lmShake .16s linear .45s infinite}" +
      "@keyframes lmPop{from{opacity:0;transform:translate(-50%,-50%) scale(.2)}to{opacity:1;transform:translate(-50%,-50%) scale(1)}}" +
      "@keyframes lmShake{0%{transform:translate(calc(-50% - 1px),calc(-50% + 1px))}50%{transform:translate(calc(-50% + 1.5px),calc(-50% - 1px))}100%{transform:translate(calc(-50% - 1px),calc(-50% + 1px))}}" +
      "#lmStage .lmShout.off{animation:none;opacity:0;transition:opacity .35s ease}" +
      "#lmStage .lmSkull{position:absolute;left:50%;top:41%;width:min(34vmin,330px);margin-left:calc(min(34vmin,330px) / -2);margin-top:calc(min(34vmin,330px) * -.55);opacity:0;pointer-events:none;z-index:9;filter:drop-shadow(0 0 28px #ff1010) drop-shadow(0 0 60px #a00000)}" +
      "#lmStage .lmSkull svg{width:100%;height:auto;display:block}" +
      "#lmStage .lmSkull{background:radial-gradient(ellipse at 50% 50%,rgba(20,0,0,.92) 0,rgba(20,0,0,.88) 52%,rgba(20,0,0,0) 74%)}" +
      "#lmStage .lmSkull.glow{animation:lmGlow 1.1s ease-in-out infinite alternate}" +
      "@keyframes lmGlow{from{filter:drop-shadow(0 0 20px #ff1010) drop-shadow(0 0 40px #a00000)}to{filter:drop-shadow(0 0 40px #ff3030) drop-shadow(0 0 90px #d00000)}}" +
      "#lmStage .lmDead{position:absolute;left:50%;top:73%;transform:translateX(-50%);width:auto;max-width:94vw;padding:.22em .75em .3em;background:#000;border:.07em solid #ff2a2a;box-shadow:0 0 18px #b00000;border-radius:.15em;text-align:center;white-space:nowrap;font:italic 700 clamp(24px,5.4vw,64px)/1.15 'IM Fell English',Georgia,serif;color:#ff2a2a;text-shadow:0 0 14px #c00000,0 3px 0 #2a0000;opacity:0;transition:opacity 1.1s ease;pointer-events:none;z-index:9}" +
      "#lmStage .lmDead.on{opacity:1}" +
      "#lmStage .lmBlack{position:absolute;inset:0;background:#000;opacity:0;transition:opacity " + TIMING.dissolve + "ms ease;z-index:9}" +
      "#lmStage .lmBlack.on{opacity:1}" +
      "#lmStage.lmShakeAll{animation:lmBg 1.2s ease-out forwards,lmRumble .12s linear infinite}" +
      "@keyframes lmRumble{0%{transform:translate(0,0)}50%{transform:translate(1px,-1px)}100%{transform:translate(0,0)}}";
    document.head.appendChild(c);
  }
  var SKULL = '<img src="' + ((window.PU && PU.lm) || (BASE + 'lm/skull.webp')) + '" alt="" style="width:100%;height:auto;display:block">';

  /* mice 1-6 are real mice, mouse 7 is the computer mouse: it comes only after six real mice, then once for every six real ones, never twice in a row */
  var realSince = 0, lastReal = -1, lastWasComp = false, noComp = false, thr = 6;
  function pick(i) {
    if (i < 6) { realSince++; lastReal = i; lastWasComp = false; return i; }
    if (realSince >= thr && !lastWasComp) { realSince = 0; thr = 6 + Math.floor(Math.random() * 2); lastWasComp = true; return 6; }
    var r; do { r = Math.floor(Math.random() * 6); } while (r == lastReal); lastReal = r; realSince++; lastWasComp = false; return r;
  }
  function spawn(i, imgs, force) {
    var box = stage.querySelectorAll(".lmMice")[Math.random() < .5 ? 0 : 1]; if (box.children.length > MAXLIVE) return;
    var idx = force != null ? force : pick(i), W = innerWidth, H = innerHeight;
    var h = Math.min(W, H) * (0.18 + Math.random() * 0.2), ratio = imgs[idx].naturalWidth / imgs[idx].naturalHeight, w = h * ratio * 1.0;
    var side = Math.floor(Math.random() * 8), m = Math.max(w, h) * 0.8, sx, sy, ex, ey;
    /* start just off one edge or corner, finish off the far side with a wobble, so the mice cross the room from every angle */
    var R = function (a, b) { return a + Math.random() * (b - a); };
    if (side == 0) { sx = -m; sy = R(0, H); ex = W + m; ey = R(0, H); }
    else if (side == 1) { sx = W + m; sy = R(0, H); ex = -m; ey = R(0, H); }
    else if (side == 2) { sx = R(0, W); sy = -m; ex = R(0, W); ey = H + m; }
    else if (side == 3) { sx = R(0, W); sy = H + m; ex = R(0, W); ey = -m; }
    else if (side == 4) { sx = -m; sy = -m; ex = W + m; ey = H * R(.5, 1.1); }
    else if (side == 5) { sx = W + m; sy = -m; ex = -m; ey = H * R(.5, 1.1); }
    else if (side == 6) { sx = -m; sy = H + m; ex = W + m; ey = H * R(-.1, .5); }
    else { sx = W + m; sy = H + m; ex = -m; ey = H * R(-.1, .5); }
    var dx = ex - sx, dy = ey - sy, ang = Math.atan2(dy, dx) * 180 / Math.PI, right = dx >= 0;
    var rot = right ? ang : ang - 180; rot = Math.max(-50, Math.min(50, rot));
    var flip = (right ? 1 : -1) != FACE[idx];
    var cxm = (sx + ex) / 2 + R(-.15, .15) * W, cym = (sy + ey) / 2 + R(-.15, .15) * H;
    var dur = R(1500, 2700) * (reduced() ? 1.4 : 1);
    var el = document.createElement("div"); el.className = "lmM"; el.style.width = w + "px"; el.style.zIndex = 1 + Math.floor(Math.random() * 3); el.dataset.c = idx == 6 ? 1 : 0;
    var im = new Image(); im.src = imgs[idx].src; im.alt = ""; im.draggable = false; if (flip) im.style.transform = "scaleX(-1)"; el.appendChild(im);
    var tr = function (x, y, r) { return "translate(" + (x - w / 2) + "px," + (y - h / 2) + "px) rotate(" + r + "deg)"; };
    box.appendChild(el);
    var wob = R(-12, 12);
    var a = el.animate([{ transform: tr(sx, sy, rot - wob) }, { transform: tr(cxm, cym, rot + wob), offset: .5 }, { transform: tr(ex, ey, rot - wob) }], { duration: dur, easing: "cubic-bezier(.3,.1,.7,.9)", fill: "forwards" });
    a.onfinish = function () { el.remove(); };
  }

  function run(opts) {
    opts = opts || {}; test = !!opts.test;
    if (running) return; running = true; css();
    stage = document.createElement("div"); stage.id = "lmStage"; stage.setAttribute("role", "alert"); stage.setAttribute("aria-label", "Laser mice!");
    stage.innerHTML = '<div class="lmFlash"></div><div class="lmMice"></div><div class="lmShout"></div><div class="lmMice lmMiceF"></div><div class="lmSkull">' + SKULL + '</div><div class="lmDead"></div><div class="lmBlack"></div>';
    stage.querySelector(".lmShout").textContent = TXT.shout; stage.querySelector(".lmDead").textContent = TXT.dead;
    document.body.appendChild(stage);
    if (!test) setEnd();
    try { var m = localStorage.getItem("escapeMute1") == "1"; if (!m) { sfx = new Audio(BASE + "lm/lasers.mp3"); sfx.preload = "auto"; sfx.volume = .85; } } catch (e) {}
    var imgs = [], left = 7, started = false;
    function go() { if (started) return; started = true; flood(imgs); }
    for (var i = 0; i < 7; i++) (function (i) { var im = new Image(); im.onload = im.onerror = function () { if (--left == 0) go(); }; im.src = BASE + "lm/mouse" + (i + 1) + ".webp"; imgs[i] = im; })(i);
    later(go, 2500);
  }
  function flood(imgs) {
    var shout = stage.querySelector(".lmShout"), rd = reduced(), n = 0, t0 = performance.now();
    if (sfx) { try { var pp = sfx.play(); if (pp && pp.catch) pp.catch(function () {}); } catch (e) {} }   /* the zaps, crashes' worth of timing: the sound file follows the same 9.2s as the flood, then the skull's thud */
    if (!rd) stage.classList.add("lmShakeAll");
    shout.classList.add("on"); if (rd) shout.style.animation = "lmPop .4s forwards";
    /* the six mice first, one after another, then the flood thickens until the skull comes */
    (function tick() {
      var t = performance.now() - t0; if (t > TIMING.flood || n >= MICE) return;
      var per = rd ? 1 : 1 + Math.floor(Math.pow(Math.min(1, t / TIMING.flood), 1.6) * 3.4);   /* the flood escalates: more mice with every pass */
      for (var q = 0; q < per && n < MICE; q++) spawn(n++, imgs);
      var k = Math.min(1, t / TIMING.flood), gap = rd ? 600 : (n < 7 ? 420 : 340 - 285 * k);
      if (lastWasComp || realSince >= thr) gap = Math.max(gap, 380);   /* air around the computer mouse, so it never flies side by side with another */
      spawnT = later(tick, Math.max(55, gap));
    })();
    later(function () { skull(); }, TIMING.flood + 200);
  }
  function skull() {
    var shout = stage.querySelector(".lmShout"), sk = stage.querySelector(".lmSkull"), dead = stage.querySelector(".lmDead");
    shout.classList.remove("on"); shout.classList.add("off");
    stage.classList.remove("lmShakeAll");
    sk.style.opacity = 1;
    var from = "scale(.02) rotate(-720deg)", to = "scale(1) rotate(0deg)";
    if (sk.animate) {
      var a = sk.animate([{ transform: from, opacity: 0 }, { transform: "scale(1.18) rotate(8deg)", opacity: 1, offset: .8 }, { transform: to, opacity: 1 }], { duration: TIMING.skullIn, easing: "cubic-bezier(.15,.7,.3,1)", fill: "forwards" });
      a.onfinish = function () { sk.classList.add("glow"); };
    } else { sk.classList.add("glow"); }
    later(function () { dead.classList.add("on"); }, TIMING.skullIn + TIMING.deadText);
    later(finish, TIMING.skullIn + TIMING.deadText + TIMING.hold);
  }
  function finish() {
    var black = stage.querySelector(".lmBlack"); black.classList.add("on");
    later(function () {
      if (test) { timers.forEach(clearTimeout); timers = []; try { if (sfx) sfx.pause(); } catch (e) {} sfx = null; stage.remove(); stage = null; running = false; return; }
      try { sessionStorage.setItem("lmDissolve1", "1"); } catch (e) {}
      location.href = BASE + "exit/index.html#cred";
    }, TIMING.dissolve + 200);
  }

  /* going to the main room first, so the mice fly in over the main room picture */
  function start(opts) {
    opts = opts || {};
    if (opts.test || onRoot()) { run(opts); return; }
    try { sessionStorage.setItem("lmRun1", "1"); } catch (e) {}
    location.href = BASE + "index.html#room";
  }
  function ask() {
    if (!window.TileBank || !TileBank.ask) { start(); return; }
    TileBank.ask({ title: "Give up?", text: TXT.ask, yes: "I give up", no: "Keep trying" }, function () { start(); });
  }
  window.LaserMice = { ask: ask, run: start, test: function () { start({ test: true }); }, text: TXT };

  /* arriving at the main room after "give up" was pressed somewhere else */
  function autorun() {
    var f = null; try { f = sessionStorage.getItem("lmRun1"); } catch (e) {}
    if (!f || !onRoot()) return;
    try { sessionStorage.removeItem("lmRun1"); } catch (e) {}
    var tries = 0; (function wait() { var r = document.getElementById("vRoom"); if ((r && !r.classList.contains("hidden")) || tries++ > 30) setTimeout(function () { run(); }, 700); else setTimeout(wait, 200); })();
  }
  function boot() { autorun(); }
  if (document.readyState !== "loading") boot(); else document.addEventListener("DOMContentLoaded", boot);
})();
