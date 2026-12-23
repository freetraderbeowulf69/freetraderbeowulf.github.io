/* THE CLUE TREE
   Players trade a valid seven-letter Scrabble word (spelled on a rack) for a clue.
   What they can ask about, and how deep the clue goes, depends on what they have found, banked and solved.

   HOW THE TREE WORKS
   - The tree is a list of THREADS (one puzzle, object or area each). A thread has an area label, a menu label, and TIERS (1 = a nudge, 2 = a pointer, 3 = nearly the answer).
   - A thread is offered only when its `when` conditions hold and its `hide` conditions do not (e.g. hide a lock's thread once the lock is open).
   - Within a thread, a tier is offered only after the tier before it has been taken, and only when its own `when` holds. So clues BRANCH:
     a deeper tier (or a whole new thread) can wait for an item, a banked tile, a solved lock, or another clue ("taken:").
   - A tier with no `text` (todo:true) is a placeholder: it is never shown to players and is listed on the Clue Tree map as "needs text".
   - Each exchange offers at most MAXOPT threads (the highest `pri`, then tree order). Each tier can be taken once. Each word can be traded once.

   CONDITIONS (all in a list must hold; "!" in front negates)
     flag:NAME    a TileBank flag is set          item:ID   an item is banked          tile:ID   a Scrabble tile is banked
     missing:A|B  at least one of these tiles is NOT banked yet                         tiles>=N  / tiles<=N   how many tiles are banked
     sheets       the reference sheets have been banked                                taken:ID  a clue (thread.tier, e.g. "uv.1") has been taken
     seen:PREFIX  the player has visited a page or view whose key starts with PREFIX. Keys look like "dir/", "dir/#view" or "dir/file.html" (see seenKey)
     seenre:REGEX the same, matched with a regular expression                                found:ID  a chest has been found (lightbox | animal | cipher | whale), banked or not
     paintings>=N / paintings<=N  how many of the three portrait puzzles have a correct answer (and so a seal)
     jigflipped   a whole five-piece strip of the jigsaw has been turned over to show its letters
     chests>=N / chests<=N  how many of the three hidden chests (lightbox, animal, cipher) have been found

   THE MENU PLAYERS SEE (CATS below): one entry per area or item, each only once its conditions hold, plus an always-on "Dealer's Choice" (see DEALER).
   The progressive clue sequences for each CATS entry are written as tiers, exactly like TREE threads. Until a sequence has text, picking that entry gives nothing and spends nothing.
*/
(function () {
  var CFG = { maxOptions: 6, cooldownMinutes: 10 /* one clue per valid trade, at most this often */, alwaysAllow: ["TWEEZES"] /* real words the frequency data wrongly calls obscure */, minCommon: 2.2 /* words rarer than this (Zipf scale) are refused as too obscure */, spendTiles: false /* tiles stay on the rack after a trade; each word can only be used once */ };

  /* ---------- THE TREE (draft text: rewrite freely; keep the ids) ---------- */
  var TREE = [
    /* ===== baseline ===== */
    { id: "start", area: "The Room", label: "Where do we begin?", pri: 9, hide: ["tiles>=6"], tiers: [
      { text: "Walk the walls. Anything that glows when you hover over it can be tapped. Scrabble tiles hide in containers, behind objects and behind locks. Bank each one as you find it." },
      { text: "Items (keys, a UV light, a letter) go in your Items tab and are used on locks elsewhere in the room. Tiles go in the Tile Bank, and the Tile Racks are where you spell words." } ] },
    { id: "tiles", area: "The Room", label: "We can't find any more tiles", pri: 5, when: ["tiles>=2", "tiles<=29"], tiers: [
      { text: "Revisit places you have only seen from a distance. Many objects open to a close-up, and a close-up can open to another." },
      { when: ["tiles>=8"], text: "Tiles are hidden by the hearth (candles, a portrait, a note), on the shelf (boxes and an elephant), in the clock, at the chess table, under the globe, in the turtle, and on the tea tray." } ] },
    { id: "sheets", area: "The Room", label: "What are the reference sheets for?", pri: 4, when: ["sheets"], tiers: [
      { text: "Each reference sheet decodes a puzzle somewhere in the room. When a lock or a message uses symbols, pictures or odd words, check which sheet shares them." } ] },

    /* ===== the hearth wall ===== */
    { id: "hearthtiles", area: "Hearth Wall", label: "Tiles by the hearth", pri: 6, when: ["missing:candle-tile-l|candle-tile-r|portrait-tile|note-tile"], tiers: [
      { text: "Four tiles are hidden above the hearth: among the candles on the left, among the candles on the right, in the framed portrait, and with the note at the centre." } ] },
    { id: "chart", area: "Hearth Wall", label: "The star chart", pri: 7, tiers: [
      { text: "The star chart above the mantle rewards a closer look. Tap into it, and tap into its close-ups." },
      { when: ["item:uv-light"], text: "Use your UV light while you are close to the chart. Some stars only show under it." },
      { text: function () { return "Look for the constellation " + starName() + ". It is named on the chart, but its stars are not joined up, so it only shows under the UV light."; } } ] },
    { id: "fire", area: "Hearth Wall", label: "The fireplace", pri: 6, hide: ["item:fire-letter"], tiers: [
      { text: "Something beside the hearth is meant for stirring the fire." },
      { text: "Stoke the fire with the poker, then look closer at the flames. Something inside is not a log." } ] },
    { id: "letter", area: "Hearth Wall", label: "The letter from the fire", pri: 8, when: ["item:fire-letter"], tiers: [
      { text: "The letter was written to a daughter. Read it slowly and notice which words are marked." },
      { todo: true } ] },
    { id: "portrait", area: "Hearth Wall", label: "The framed portrait", pri: 4, hide: ["flag:whoAreYou"], tiers: [
      { text: "The portrait on the mantle is more than decoration. Look at its back and its side." },
      { todo: true } ] },

    /* ===== light ===== */
    { id: "uv", area: "The Lightbox Chest", label: "A UV light?", pri: 8, hide: ["item:uv-light"], tiers: [
      { text: "A UV light is locked inside the lightbox chest. Its beam shows hidden marks on charts, the globe, the lunar chart and posters." },
      { when: ["!flag:lightboxOpen"], text: "The lightbox chest opens with a sequence. Look for a pattern repeated elsewhere in the room." },
      { todo: true } ] },

    /* ===== first painting / the whale ===== */
    { id: "whale", area: "Painting One", label: "The whale box", pri: 7, hide: ["flag:whaleOpen"], tiers: [
      { text: "A box on the first painting's wall needs a key. Think of a famous whale." },
      { when: ["!item:moby-key"], text: "Look on the shelf. A key is hidden among the Moby Dick things." },
      { when: ["item:moby-key"], text: "You are carrying the Moby Dick key. Use it on the whale box on the first painting's wall." } ] },

    /* ===== the shelf, the clock and the chest ===== */
    { id: "shelf", area: "The Shelf", label: "Tiles on the shelf", pri: 5, when: ["missing:box-O|box-X|elephant-C|mobybox-E|oldbook-o"], tiers: [
      { text: "The shelf hides five tiles: in the boxes, with the elephant and inside an old book." } ] },
    { id: "clock", area: "The Clock", label: "The clock", pri: 5, when: ["missing:clock-t1|clock-t2|clock-t3"], tiers: [
      { text: "Inspect the clock from the side. Something on it can be opened." },
      { text: "Three tiles sit inside the opened clock." } ] },
    { id: "chest", area: "The Chest", label: "The locked chest", pri: 6, hide: ["flag:chestOpen"], tiers: [
      { text: "The chest needs a key. Keys are carried, not guessed." },
      { when: ["!item:clock-key"], text: "A key to the chest is connected to the clock." } ] },
    { id: "diary", area: "The Chest", label: "The locked book", pri: 6, when: ["flag:diaryOut"], hide: ["flag:diaryUnlocked"], tiers: [
      { text: "The locked book opens with a seven-letter word." },
      { todo: true }, { todo: true } ] },
    { id: "cipher", area: "The Chest", label: "The cipher", pri: 6, when: ["item:chest-cipher"], tiers: [
      { text: "A reference sheet translates the cipher's symbols." },
      { todo: true } ] },

    /* ===== the front corner, birdcage and stand ===== */
    { id: "cryptex", area: "Front Corner", label: "The cryptex", pri: 6, hide: ["flag:cryptexOpen"], tiers: [
      { text: "The cryptex wants a word. Its rings are the only clue to its spelling; the word itself lives somewhere else in the room." },
      { todo: true }, { todo: true } ] },
    { id: "zodiac", area: "Front Corner", label: "The animal-symbol lock", pri: 6, hide: ["flag:zodiacLock"], tiers: [
      { text: "The lock with animal symbols pairs with the Chinese Zodiac reference sheet." },
      { todo: true }, { todo: true } ] },
    { id: "animalchest", area: "Birdcage & Stand", label: "The animal chest", pri: 5, hide: ["flag:animalChestOpen"], tiers: [
      { text: "The animal chest takes a code. Look at which animals are shown around the room, and in what order." },
      { todo: true }, { todo: true } ] },
    { id: "birdcage", area: "Birdcage & Stand", label: "The birdcage", pri: 6, hide: ["flag:birdcageOpen"], tiers: [
      { text: "The birdcage lock takes a key. Keys come out of containers you have already solved." },
      { when: ["item:cryptex-key"], text: "You are carrying a key from the cryptex. Try it on the birdcage lock." } ] },
    { id: "birddoor", area: "Birdcage & Stand", label: "The little door", pri: 5, hide: ["flag:birdDoorOpen"], tiers: [
      { text: "The door by the birdcage has its own key." },
      { when: ["item:door-key"], text: "You are carrying the door key. Use it on the door beside the birdcage." } ] },

    /* ===== tiles that need a particular action ===== */
    { id: "globe", area: "The Globe Table", label: "The globe table", pri: 5, hide: ["flag:globeLifted"], tiers: [
      { text: "Something is hidden underneath the globe. Try lifting it." } ] },
    { id: "turtle", area: "The Left Side", label: "The turtle", pri: 4, hide: ["flag:turtleEmptied"], tiers: [
      { text: "The turtle is hollow, and it is not empty." } ] },
    { id: "tea", area: "The Tea Tray", label: "The tea tray", pri: 4, when: ["!tile:butter-tile"], tiers: [
      { text: "Look at everything on the tea tray, including the butter." } ] },
    { id: "bgcup", area: "Backgammon & Go", label: "The backgammon cups", pri: 6, when: ["missing:bgn-die-R|bgn-die-L"], tiers: [
      { when: ["!tile:bgn-die-R"], text: "Start with the cup on the right side of the board. Cast its die." },
      { when: ["tile:bgn-die-R"], text: "With the right die banked, the left cup is ready to cast." } ] },
    { id: "godrawers", area: "Backgammon & Go", label: "The Go board", pri: 6, when: ["missing:bgn-go-black|bgn-go-white"], tiers: [
      { text: "The Go board has two drawers, one on each side of it. A golden knob opens one." } ] },
    { id: "chess", area: "The Chess Table", label: "The chess table", pri: 5, when: ["missing:chess-glass|chess-rook"], tiers: [
      { text: "Two tiles hide at the chess table: one by a glass, one with a rook." } ] },
    { id: "puzzle", area: "Puzzle Table", label: "The puzzle pieces", pri: 6, hide: ["flag:puzzleSolved"], tiers: [
      { text: "The loose pieces on the puzzle table join together into one shape." },
      { todo: true } ] },
    { id: "puzzle2", area: "Puzzle Table", label: "The finished puzzle", pri: 7, when: ["flag:puzzleSolved"], tiers: [
      { text: "Turn the assembled pieces over. The other side carries letters." } ] },

    /* ===== the Mary Oliver / harvest-moon sequence, and the compass ===== */
    { id: "oliver", area: "Mary Oliver", label: "The poem and the harvest moon", pri: 7, tiers: [
      { text: "This sequence asks for a date and a latitude." },
      { text: "The date is November 5th, and the latitude is 42 degrees North." } ] },
    { id: "compass", area: "The Compass", label: "The compass", pri: 7, when: ["flag:gramoSeen"], tiers: [
      { text: "Point the needle first, then choose the right dragon. Both the direction and the colour matter." },
      { text: "The direction is the one every traveller learns first. Think of where the needle always wants to point." },
      { text: "North, and the red dragon." } ] }
  ];

  /* ---------- where the player has been ---------- */
  var KS = "clueSeen1";
  function seenKey() {
    var p = location.pathname.split("/"), file = p.pop(), dir = p.pop() || "";
    if (file === "index.html") file = "";
    var h = location.hash.replace(/^#/, "");
    return dir + "/" + file + (h ? "#" + h : "");
  }
  function seenList() { try { var v = JSON.parse(localStorage.getItem(KS) || "[]"); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
  function markSeen() { try { var k = seenKey(), l = seenList(); if (l.indexOf(k) < 0) { l.push(k); localStorage.setItem(KS, JSON.stringify(l)); } } catch (e) {} }
  markSeen();
  try {
    ["replaceState", "pushState"].forEach(function (fn) { var o = history[fn]; history[fn] = function () { var r = o.apply(this, arguments); markSeen(); return r; }; });
    window.addEventListener("hashchange", markSeen);
  } catch (e) {}
  function hasSeen(prefix) { return seenList().some(function (k) { return k.indexOf(prefix) === 0; }); }
  function hasSeenRe(re) { var r = new RegExp(re); return seenList().some(function (k) { return r.test(k); }); }
  var CHEST_SEEN = { lightbox: "^(fc/#(inner|lbclose|lbnote)|lb/)", animal: "^bc/#(chest|aopen)", cipher: "^chest/", whale: "^p1n/#(box|lock|open)" };
  function chestFound(id) { var f = false; try { f = TB().hasChest(id); } catch (e) {} return f || hasSeenRe(CHEST_SEEN[id] || "$^"); }
  function paintingsSolved() { try { var st = JSON.parse(localStorage.getItem("seals-hub-v4") || "null"); return st && Array.isArray(st.s) ? st.s.filter(function (n, i, a) { return a.indexOf(n) === i; }).length : 0; } catch (e) { return 0; } }
  /* has the player flipped over all five pieces of one of the five-letter strips (the strips that spell the clear chest's code)? */
  function jigFlipped() { try { var o = JSON.parse(localStorage.getItem("puz-v3") || "null"); if (!o) return false; return [0, 1, 2].some(function (r) { return [0, 1, 2, 3, 4].every(function (i) { var p = o["p" + r + "_" + i]; return p && p[2] === 1; }); }); } catch (e) { return false; } }
  function chestsFound() { return ["lightbox", "animal", "cipher"].filter(chestFound).length; }

  /* ---------- THE MENU: what a player can ask for help with ----------
     Each entry is a thread (see above). Its `when` says when it appears in the menu. Its tiers are the progressive clue sequence: still to be written (todo).
     Names follow the game plan: after a player has linked a portrait's note or QR code it is called by its theme. */
  function TD(n) { return [{ todo: true }]; }

  /* ---------- the wine bottle, the chess table, the mahjong tiles and the message in a bottle ----------
     Where the player is in the story (the PHASE): A = the wine bottle is still shut; B = it has been opened but the when / where / what page is not solved;
     C = that page is solved (the gramophone page) but the mahjong compass has no correct answer; D = the compass is passed (and the scroll is not yet answered). */
  var KINDS_MJ = "mjKinds1";
  function phase() { if (!test("flag:gramoSeen")) return test("flag:bottleLock") ? "B" : "A"; return test("flag:compassDone") ? "D" : "C"; }
  function tk(id) { return taken().indexOf(id) >= 0; }
  function mk(id, area, text) { return { id: id, area: area, label: "", text: text }; }
  var CHESS = "The chess table", MJ = "The mahjong tiles", WINE = "The wine bottle", MIB = "Message in a bottle";
  var UNDER_TXT = "Seems you\u2019re interested in my game tables. But have you tried checking *under* them?";
  /* how many of the four game tables' overhead shots (globe/mahjong, playing cards, chess, go/backgammon) have been opened */
  function tablesSeen() { return ["^gt/#(table|note)", "^cards/", "^chess/game\\.html", "^bgn/#table"].filter(hasSeenRe).length; }
  var SHARED_A2 = "Can you finish a game you haven’t really begun? Slow down. Pour yourself a drink.";
  function chessShows() {
    var p = phase();
    if (p === "A") return !(tk("cht.a2") || tk("mjt.a2"));
    if (p === "B") return false;          /* bottle open, when/where/what unsolved: only "Message in a bottle" is offered */
    if (p === "C") return !tk("cht.c1");
    return !tk("cht.d2");
  }
  function mahjongShows() {
    var p = phase();
    if (p === "A") return !(tk("cht.a2") || tk("mjt.a2"));
    if (p === "B") return false;
    if (p === "C") return !tk("mjt.c2");
    return p !== "D";
  }
  function wineShows() {
    if (tk("winetime.1") || test("flag:bottleLock") || test("flag:gramoSeen") || test("scroll")) return false;
    return (test("seen:chess/game.html") && test("seenre:^gt/#(table|note)")) || test("seen:bottle/#");
  }
  /* a game table has been clicked (the chess table, or the globe + mahjong-tiles table) */
  function tableSeen() { return test("seen:chess/") || test("seen:gt/"); }
  /* a player who has looked at a game table but never clicked the wine bottle gets this nudge first, before any other chess / mahjong clue (and before "Is it time for a drink?") */
  function underHint(area) {
    if (tk("under.1") || test("seen:bottle/") || !tableSeen()) return null;
    return mk("under.1", area, UNDER_TXT);
  }
  function chessClue() {
    var p = phase();
    if (p === "A") { var u = underHint(CHESS); if (u) return u; if (!tk("cht.a1")) return mk("cht.a1", CHESS, "A game of kings, a game of sparrows. Perhaps some wine will point an arrow."); if (!tk("cht.a2")) return mk("cht.a2", CHESS, SHARED_A2); return null; }
    if (p === "B") return null;          /* (the clue for this stage has not been written yet) */
    if (p === "C") return tk("cht.c1") ? null : mk("cht.c1", CHESS, "*A game of sparrows guides the way*...perhaps this is not yet the game to play.");
    if (test("scroll")) return null;
    if (test("ls:chessKnightKing1")) {          /* a knight has taken a king: the clue depends on which knight wins this game */
      if (tk("cht.d2")) return null;
      return test("round:g8") ? mk("cht.d2", CHESS, "A dark knight is always alluring. But is his the victory you will be securing? Ebony and ivory both take aim. But in the end, who wins this game?")
                              : mk("cht.d2", CHESS, "A fairytale hero is always a charmer. But which is your knight in shining armor? Ebony and ivory both take aim. But in the end, who wins this game?");
    }
    return tk("cht.d1") ? null : mk("cht.d1", CHESS, "It appears two kings are poised to die, but do you know which to take and why? Ebony and ivory—a final play. Make your move. Then win the day.");
  }
  function mahjongClue() {
    var p = phase();
    if (p === "A") { var u = underHint(MJ); if (u) return u; if (!tk("mjt.a1")) return mk("mjt.a1", MJ, "A game from the East, a game from the West. Perhaps some wine will guide your quest."); if (!tk("mjt.a2")) return mk("mjt.a2", MJ, SHARED_A2); return null; }
    if (p === "B" || p === "D") return null;          /* (stage B: the clue has not been written yet; D: the compass is passed) */
    if (test("mjall")) return tk("mjt.c2") ? null : mk("mjt.c2", MJ, "By sorting tiles you’ve made a good bet, but how many tiles are in each set?");
    return tk("mjt.c1") ? null : mk("mjt.c1", MJ, "What’s gone will lead you through…but which of these to pursue?");
  }
  function wineClue() { return tk("winetime.1") ? null : mk("winetime.1", WINE, "Is it time for a drink?"); }
  function choosePhase(o, word, done, back) { if (PEEK) { PEEK.o = o && o.text ? o : null; return; } if (!o || !o.text) return nothing(word, back); choose(word, o, done); }

  /* Message in a bottle: the first time, a pointer back to the message (or, if the message is still out, the two clues are linked); after that, a choice of whichever of when / where / what is still unsolved */
  function onOliver() { return /\/bottle\/oliver\.html$/.test(location.pathname); }
  function showMessageOnQuote() {
    var go = function () { try { TB().openMessage({ unroll: true }); } catch (e) {} };
    if (onOliver()) go(); else { try { location.href = BASE + "../bottle/oliver.html#msglink"; } catch (e) {} }
  }
  function msgBottleFlow(c, word, done, back) {
    if (PEEK) return;
    if (!tk("mib.1")) {
      var away = false; try { away = localStorage.getItem("msgPutAway1") === "1"; } catch (e) {}
      var o = away ? mk("mib.1", MIB, "Make sure you’re not forgetting the message that brought you here; it may be the key to deciphering this quote.")
                   : mk("mib.1", MIB, "It appears these two clues are linked…");
      if (!away) { try { localStorage.setItem("msgLink1", "1"); } catch (e) {} }
      return choose(word, o, function () { showMessageOnQuote(); if (done) done(); });
    }
    return nothing(word, back);
  }
  var PICASSO = "“Every now and then one paints a picture that seems to have opened a door and serves as a stepping stone to other things…” (Pablo Picasso)\n\nI wonder what sort of things these pictures lead to…";
  var CATS = [
    { id: "cards", area: "The playing cards", label: "The playing cards", when: ["seen:cards/deck.html"], tiers: TD(),
      custom: function (c, word, done, back) { return cardsFlow(c, word, done, back); } },
    { id: "chess", area: "The chess table", label: "The chess table", when: ["!scroll"], tiers: TD(), show: function () { return tableSeen() && (chessShows() || !!chessKey()); },
      custom: function (c, word, done, back) { return chessFlow(c, word, done, back); } },
    { id: "mahjong", area: "The mahjong tiles", label: "The mahjong tiles", when: ["!scroll"], tiers: TD(), show: function () { return tableSeen() && mahjongShows(); },
      custom: function (c, word, done, back) { return choosePhase(mahjongClue(), word, done, back); } },
    { id: "gobg", area: "Go + Backgammon table", label: "Go + Backgammon table", when: ["seen:bgn/#table"], hide: ["wt:C"], tiers: TD(),
      custom: function (c, word, done, back) { return gobgFlow(c, word, done, back); } },
    { id: "gogo", area: "Go board", label: "Go board", when: ["seen:bgn/#table", "flag:bgn:flipped", "flag:bgn:qr"], hide: ["wt:C"], tiers: TD(),
      custom: function (c, word, done, back) { return goBgFlow(c, word, done, back, "go"); } },
    { id: "gobgm", area: "Backgammon", label: "Backgammon", when: ["seen:bgn/#table", "flag:bgn:flipped", "flag:bgn:qr"], hide: ["wt:C"], tiers: TD(),
      custom: function (c, word, done, back) { return goBgFlow(c, word, done, back, "bg"); } },
    { id: "portraits", area: "The three portraits", label: "The three portraits", when: ["seenre:^(p1n/$|fc/$|corner/#(near|paint|paintW|note))"], tiers: [
      { opt: true, when: ["!seenre:^st/#painting"], text: PICASSO },
      { when: ["seen:st/#painting-1", "seen:st/#painting-2", "seen:st/#painting-3", "paintings>=1"], text: "Interesting. It appears in this case, a picture is not worth a thousand words, but only one. A one word answer satisfied at least one portrait puzzle. Perhaps this is true for all three…" } ] },
    { id: "whoareyou", area: "Who are you?", label: "Who are you?", when: ["paintings>=3", "!flag:whoAreYou"], tiers: [
      { opt: true, when: ["!seen:fw/#letter"], text: "Brrr, it’s getting cold in here! Has someone let the fire go out?" },
      { when: ["seen:fw/#letter"], text: "To whom would a loving father leave his greatest treasure, I wonder…" } ] },
    { id: "books", area: "The books", label: "The books", when: ["seenre:^shelf/#(book_[lmr]_[^_]+_|moby_open)"], tiers: TD(),
      custom: function (c, word, done, back) { return booksFlow(c, word, done, back); } },
    { id: "tray", area: "The tasting tray", label: "The tasting tray", when: ["seenre:^tea/#(butter_closed|butter_tile|butter_empty|honey_closed|honey_open|jar_closed|tea_open|vial_full|glass_full|glass_empty|bottle|salt)"], tiers: TD(),
      custom: function (c, word, done, back) { return trayFlow(c, word, done, back); } },
    { id: "musicnotes", area: "The music box", label: "The music box", when: [], tiers: TD(), show: function () { return songsShow(); },
      custom: function (c, word, done, back) { return songsFlow(c, word, done, back); } },
    { id: "starchart", area: "The star chart", label: "The star chart", when: [], tiers: TD(), show: function () { return starsShow(); },
      custom: function (c, word, done, back) { return starsFlow(c, word, done, back); } },
    { id: "anna", area: "Anna’s code", label: "Anna’s code", when: ["flag:whoAreYou", "!flag:chestOpen"], tiers: TD(),
      custom: function (c, word, done, back) { return annaFlow(c, word, done, back); } },
    { id: "veritas", area: "The “Veritas” chest", label: "The “Veritas” chest", when: ["seenre:^(fc/#(inner|chest|chestclose|lock)|chest/)"], hide: ["flag:chestOpen"], tiers: [
      { when: ["!flag:chestNoteSeen"], text: "Can you open a chest you haven’t properly inspected?" } ] },
    { id: "clearchest", area: "The clear chest", label: "The clear chest", when: ["seenre:^(fc/#(inner|lbclose|lbnote)|lb/)"], hide: ["flag:lightboxOpen", "taken:clearchest.2"], tiers: [
      { opt: true, when: ["!seen:fc/#lbnote"], text: "You can see through this chest. But have you looked *inside*?" },
      { when: ["seen:fc/#lbnote", "!jigflipped"], text: "Seems like you have all the pieces you need. If you need help putting them together, give me another word. I love a good puzzle." } ] },
    { id: "jigsaw", area: "Jigsaw puzzle", label: "Jigsaw puzzle", when: ["taken:clearchest.2"], hide: ["flag:lightboxOpen"], tiers: [{ todo: true }],
      action: { ask: "Exchange clue for help with jigsaw puzzle?", log: "I put five more of the jigsaw pieces together for you.", intro: "Great. Give me one second…(I’m good at puzzles)", go: "puz/index.html#jigassist" } },
    { id: "zlock", area: "The zodiac lock", label: "The zodiac lock", when: ["flag:animalChestOpen", "seenre:^fc/#(chestclose|lock|slid|chestopen)"], hide: ["flag:zodiacHelp", "flag:zodiacLock"], tiers: [{ todo: true }],
      custom: function (c, word, done, back) { return zlockFlow(c, word, done, back); },
      _old: { ask: "Care for help with this one? Happy to do it. Just give me your word…", yes: "Exchange word for help with zodiac lock", no: "Not now",
        log: "Excellent. Sure enough, six animals that appear on this lock still remain on the loose. But I’ve tagged them throughout this room. Should be easy enough to find them…if you know where to look.",
        intro: "Excellent. Sure enough, six animals that appear on this lock still remain on the loose. But I’ve tagged them throughout this room. Should be easy enough to find them…if you know where to [[look]].",
        before: function () { try { TB().setFlag("zodiacHelp", true); } catch (e) {} } } },
    { id: "cryptex", area: "The cryptex", label: "The cryptex", when: ["flag:zodiacLock", "seenre:^fc/#(cryout|cryptex|cryopen|crytube)"], hide: ["flag:cryptexOpen"], tiers: [
      { text: "If you can make a seven letter word, sure you can think of one with only SIX." } ] },
    { id: "wine", area: "The wine bottle", label: "The wine bottle", when: [], tiers: TD(), show: function () { return wineShows(); },
      custom: function (c, word, done, back) { return choosePhase(wineClue(), word, done, back); } },
    { id: "msgbottle", area: "Message in a bottle", label: "Message in a bottle", when: ["seen:bottle/oliver.html", "!flag:gramoSeen"], tiers: TD(),
      custom: function (c, word, done, back) { return msgBottleFlow(c, word, done, back); } },
    { id: "song1", area: "Song #1", label: "Song #1", when: ["flag:song1", "!flag:songId1", "!flag:lyrics1"], tiers: [{ todo: true }],
      action: { ask: "Exchange clue for lyrics to song?", log: "Lyrics to Song #1, unlocked at the music box organ.", before: function () { try { TB().setFlag("lyrics1", true); } catch (e) {} }, go: "shelf/index.html?play=1#book_l_oldbook_open" } },
    { id: "song2", area: "Song #2", label: "Song #2", when: ["flag:song2", "!flag:songId2", "!flag:lyrics2"], tiers: [{ todo: true }],
      action: { ask: "Exchange clue for lyrics to song?", log: "Lyrics to Song #2, unlocked at the music box organ.", before: function () { try { TB().setFlag("lyrics2", true); } catch (e) {} }, go: "shelf/index.html?play=2#book_l_oldbook_open" } },
    { id: "song3", area: "Song #3", label: "Song #3", when: ["flag:song3", "!flag:songId3", "!flag:lyrics3"], tiers: [{ todo: true }],
      action: { ask: "Exchange clue for lyrics to song?", log: "Lyrics to Song #3, unlocked at the music box organ.", before: function () { try { TB().setFlag("lyrics3", true); } catch (e) {} }, go: "shelf/index.html?play=3#book_l_oldbook_open" } },
    { id: "songs", area: "Songs", label: "Songs", when: ["flag:songId1", "flag:songId2", "flag:songId3"], tiers: [
      { text: "“It’s odd, for I’m not regularly musical, but I always think of my books as music before I write them” (Virginia Woolf)\n\nWhat a lovely idea. Isn’t there another Woolf-ish thought in this room somewhere?" } ] }
  ];

  /* Dealer's Choice: first the preliminary clues whose conditions hold (one at random), then one notebook nudge, then a random clue from whatever the player has open. */
  var DEALER = [
    { id: "portraits.1", when: ["!seenre:^st/#painting"], text: PICASSO },
    { id: "under.1", when: ["tables>=2", "!seen:bottle/"], text: UNDER_TXT },
    { id: "dc.walls", when: ["!found:lightbox", "!found:cipher", "seenre:^(right/|wall/|corner/#(near|paint|paintW|note)|p1n/|fw/)"], text: "So much history on these walls. And inside them, if you know where to look…" },
    { id: "dc.chests", when: ["chests>=1", "chests<=2"], text: function () { return chestsFound() === 1 ? "You’ve found one hidden chest. Can you find another?" : "You’ve found two hidden chests. Can you find the last one?"; } }
  ];
  var DEALER_FIRE = { id: "whoareyou.1", when: ["!seen:fw/#letter"], text: "Brrr, it’s getting cold in here! Has someone let the fire go out?" };   /* only once every clue above is used up */
  var DEALER_LAST = { id: "dc.notebook", text: "I see you have a notebook. If you use it, I may be able to help you." };
  var ANNA = { id: "anna.1", when: ["flag:whoAreYou", "!flag:chestOpen"] };   /* the three diary numbers are earned (Anna is known) but the Veritas chest, and so the diary, is not open yet */
  function annaClue() {
    var found = test("seenre:^(fc/#(inner|chest|chestclose|lock)|chest/)");
    return { id: ANNA.id, area: "Anna’s code", label: "", text: "You have a code, but do you know where it goes? There are THREE locks with three digit combos in this room. " + (found ? "Do you have access to them all? What haven’t you yet opened?" : "Have you found them all? What haven’t you yet opened?") };
  }
  function annaFlow(c, word, done, back) { if (taken().indexOf(ANNA.id) >= 0) return nothing(word, back); return choose(word, annaClue(), done); }
  function peekClue(c) { PEEK = { o: null }; try { c.custom(c, null, function () {}, function () {}); } catch (e) {} var o = PEEK.o; PEEK = null; return o; }
  function dealerPool() {
    var pool = [], seen = {}, add = function (o) { if (o && o.text && !seen[o.id]) { seen[o.id] = 1; pool.push(o); } };
    CATS.forEach(function (c) { if (c.id === "anna" || !catOpen(c)) return; if (c.custom) add(peekClue(c)); else if (!c.action) (c.items || [c]).forEach(function (th) { add(offerOf(th)); }); });
    options().forEach(add);
    return pool;
  }
  function dealerOffer() {
    var tk = taken(), mk = function (d) { return { id: d.id, area: "Dealer’s Choice", label: "", text: typeof d.text === "function" ? d.text() : d.text, draft: !!d.draft }; };
    if (all(ANNA.when) && tk.indexOf(ANNA.id) < 0) return mk(annaClue());   /* the priority clue */
    var base = DEALER.filter(function (d) { return tk.indexOf(d.id) < 0 && all(d.when); });
    if (tk.indexOf(DEALER_FIRE.id) < 0 && all(DEALER_FIRE.when)) base.push(DEALER_FIRE);
    if (!base.length && tk.indexOf(DEALER_LAST.id) < 0) base.push(DEALER_LAST);
    var pool = dealerPool();
    /* baseline clues are favoured (3 in 4) so that nobody races ahead of the basics; otherwise a clue from a menu item the player has opened */
    if (base.length && (!pool.length || Math.random() < 0.75)) return mk(base[Math.floor(Math.random() * base.length)]);
    if (!pool.length) return null;
    var p = pool[Math.floor(Math.random() * pool.length)];
    return { id: p.id, area: "Dealer’s Choice", label: p.area, text: p.text, draft: p.draft };
  }
  /* once a menu item has no clue left to give, and nothing can bring one back, it leaves the menu */
  function spentOut(c) {
    if (c.id === "msgbottle") return tk("mib.1");
    if (c.id === "anna") return tk(ANNA.id);
    if (c.id === "starchart") { var sk = starKey(); return (!sk || jget(KSTAR, []).indexOf(sk) >= 0) && (tk("stars.found") || !!sk); }
    try {
      if (c.id === "cards") { var lv0 = +jget("deckLv1", 0) || 0; return lv0 >= 5 || (lv0 >= 4 && tk("cards.game")); }
      if (c.id === "gobg") return tk("gobg.hands") && tk("gobg.two");
      if (c.id === "tray") { var at0 = trayParse(); return !!(at0 && at0.ok && at0.ordered && tk("tray.cabot")); }
    } catch (e) {}
    if (c.custom || c.action || c.items || !c.tiers) return false;
    for (var i = 0; i < c.tiers.length; i++) {
      var t = c.tiers[i];
      if (tk(c.id + "." + (i + 1))) continue;
      if (t.opt && !t.todo && !all(t.when)) continue;   /* an optional tier that no longer applies */
      return false;
    }
    return true;
  }
  function catOpen(c) {
    if (!all(c.when) || (c.hide && c.hide.some(test))) return false;
    if (c.show && !c.show()) return false;
    if (spentOut(c)) return false;
    return c.items ? c.items.some(function (i) { return all(i.when); }) : true;
  }
  function menuEntries() { return CATS.filter(catOpen); }

  /* ---------- state ---------- */
  var KT = "clueTaken1", KW = "clueWords1", KL = "clueLog1", KB = "clueCredits1", KC = "clueLast1";
  function jget(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || "null"); return v == null ? d : v; } catch (e) { return d; } }
  function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function taken() { return jget(KT, []); }
  function words() { return jget(KW, []); }
  function log() { return jget(KL, []); }
  function credits() { return Math.max(0, +jget(KB, 0) || 0); }
  function cooldownLeft() { var until = +jget(KC, 0) || 0, ms = until - Date.now(); return ms > 0 && ms <= CFG.cooldownMinutes * 60000 + 1000 ? ms : 0; }
  function mmss(ms) { var t = Math.ceil(ms / 1000), m = Math.floor(t / 60), sec = t % 60; return m + ":" + (sec < 10 ? "0" : "") + sec; }
  function startCooldown(min) { jset(KC, Date.now() + (min || CFG.cooldownMinutes) * 60000); }
  /* trading pace: KTR = recent valid trades [{w,t}], KWARN = when the "Careful" warning was given.
     Two very distinct words inside a minute earns a warning; a third distinct word within 30s of it = ten-minute cooldown (+ranking strike).
     A quick follow-up that is only a small swap (marking/parking, mocking/docking, a new suffix) is fine, but starts a five-minute rest with no strike. */
  var KTR = "clueTrades1", KWARN = "clueWarn1";
  function similar(a, b) {
    var i, d = 0, n = Math.min(a.length, b.length), pre = 0, suf = 0;
    for (i = 0; i < n; i++) if (a[i] !== b[i]) d++;
    while (pre < n && a[pre] === b[pre]) pre++;
    while (suf < n && a[a.length - 1 - suf] === b[b.length - 1 - suf]) suf++;
    return d <= 2 || pre >= 4 || suf >= 4;
  }
  function judgeTrade(word) {
    var now = Date.now(), t = jget(KTR, []), p = t[t.length - 1];
    if (!p || now - p.t >= 60000 || similar(p.w, word)) return null;
    var wa = +jget(KWARN, 0) || 0;
    if (wa && now - wa < 30000) { jset(KWARN, 0); startCooldown(CFG.cooldownMinutes); strike("lock", String(now)); return "ten"; }
    jset(KWARN, now); return "warn";
  }
  function recordTrade(word) {
    var now = Date.now(), t = jget(KTR, []), p = t[t.length - 1];
    if (p && now - p.t < 60000 && similar(p.w, word)) startCooldown(5);
    t.push({ w: word, t: now }); jset(KTR, t.slice(-6));
    try { var z = W7 && W7[word] ? (W7[word] - 1) / 10 : null; if (z != null) { var st = jget("escapeStats1", {}); st.wz = st.wz || {}; st.wz[word] = z; jset("escapeStats1", st); } } catch (e) {}
  }
  var WARN_TXT = "Careful. If you\u2019re not forming these words yourself, we\u2019ll have to clear your racks.";
  function coolTxt(ms) { return "You can trade another word in " + mmss(ms) + ". Please don\u2019t try to trade until then. Keep exploring, and you can still rearrange your tiles."; }
  function setCredits(n) { jset(KB, Math.max(0, n)); changed(); }
  function changed() { drawTab(); try { window.dispatchEvent(new Event("ct-change")); } catch (e) {} }
  function TB() { return window.TileBank; }

  function test(c) {
    var neg = c.charAt(0) === "!"; if (neg) c = c.slice(1);
    var r, tb = TB(), m;
    if (c.indexOf("flag:") === 0) r = tb.flag(c.slice(5));
    else if (c.indexOf("item:") === 0) r = tb.hasItem(c.slice(5));
    else if (c.indexOf("tile:") === 0) r = tb.has(c.slice(5));
    else if (c.indexOf("missing:") === 0) r = c.slice(8).split("|").some(function (id) { return !tb.has(id); });
    else if (c === "sheets") r = tb.hasSheets();
    else if ((m = c.match(/^tables>=(\d+)$/))) r = tablesSeen() >= +m[1];
    else if ((m = c.match(/^paintings(>=|<=)(\d+)$/))) r = m[1] === ">=" ? paintingsSolved() >= +m[2] : paintingsSolved() <= +m[2];
    else if (c === "jigflipped") r = jigFlipped();
    else if (c.indexOf("wt:") === 0) { var wo = jget("bottle-v3", {}) || {}, wd = (wo.seq && wo.seq.winthrop) || {}; r = !!wd[c.slice(3)] || (wo.s || []).indexOf(2) >= 0; }
    else if (c.indexOf("seen:") === 0) r = hasSeen(c.slice(5));
    else if (c.indexOf("seenre:") === 0) r = hasSeenRe(c.slice(7));
    else if (c.indexOf("found:") === 0) r = chestFound(c.slice(6));
    else if ((m = c.match(/^chests(>=|<=)(\d+)$/))) r = m[1] === ">=" ? chestsFound() >= +m[2] : chestsFound() <= +m[2];
    else if (c.indexOf("taken:") === 0) r = taken().indexOf(c.slice(6)) >= 0;
    else if (c.indexOf("ls:") === 0) { try { r = !!localStorage.getItem(c.slice(3)); } catch (e) { r = false; } }          /* a plain saved key exists (e.g. the chess table: a knight has taken a king) */
    else if (c === "scroll") { var so = jget("bottle-v3", {}) || {}; r = (so.s || []).indexOf(3) >= 0; }          /* the scroll has been answered: its seal is earned */
    else if (c === "mjall") { var kk = jget("mjKinds1", []) || []; r = ["we", "ws", "ww", "wn"].some(function (k) { return kk.indexOf(k) >= 0; }) && ["dr", "dg", "dw"].some(function (k) { return kk.indexOf(k) >= 0; }); }          /* one of each wind and dragon is in the mahjong bank */
    else if (c.indexOf("round:") === 0) r = ((jget("mjRound1", {}) || {}).k) === c.slice(6);          /* which knight wins this game: b1 (black takes the white king) or g8 */
    else if ((m = c.match(/^tiles(>=|<=)(\d+)$/))) r = m[1] === ">=" ? tb.all().length >= +m[2] : tb.all().length <= +m[2];
    else r = false;
    return neg ? !r : r;
  }
  function all(list) { return !list || list.every(test); }

  function lab(th) { return typeof th.label === "function" ? th.label() : th.label; }
  /* what a thread offers right now: its first untaken tier, if it is open */
  function offerOf(th) {
    if (!all(th.when) || (th.hide && th.hide.some(test))) return null;
    var tk = taken();
    for (var i = 0; i < th.tiers.length; i++) {
      var id = th.id + "." + (i + 1);
      if (tk.indexOf(id) >= 0) continue;
      var t = th.tiers[i];
      if (t.opt && !t.todo && !all(t.when)) continue;   /* an optional tier that does not apply is passed over */
      if (t.todo || !all(t.when)) return null;       /* the next tier is closed (or not written yet) */
      return { id: id, thread: th, tier: i + 1, area: th.area, label: lab(th), text: typeof t.text === "function" ? t.text() : t.text, draft: !!t.draft, pri: th.pri || 0 };
    }
    return null;                                      /* every tier taken */
  }

  function options() {
    var out = [];
    TREE.forEach(function (th, n) { var o = offerOf(th); if (o) { o.n = n; out.push(o); } });
    out.sort(function (a, b) { return b.pri - a.pri || a.n - b.n; });
    return out;
  }
  function take(optId) {
    var o = options().filter(function (x) { return x.id === optId; })[0]; if (!o) return null;
    var tk = taken(); tk.push(o.id); jset(KT, tk); return o;
  }

  /* ---------- the word list ---------- */
  var BASE = (function () { var s = document.currentScript && document.currentScript.src; return s ? s.replace(/[^\/]*$/, "") : "../clues/"; })();
  var W7 = null, W7p = null;
  function loadWords() {
    if (W7) return Promise.resolve(W7);
    if (!W7p) W7p = fetch(BASE + "words7.txt").then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { var s = {}; t.split("\n").forEach(function (w) { if (!w) return; var p = w.trim().split(" "); s[p[0]] = (+p[1] || 0) + 1; /* 1 + frequency in tenths of a Zipf unit */ }); W7 = s; return s; });
    return W7p;
  }

  /* ---------- the exchange window ---------- */
  var css = document.createElement("style");
  css.textContent =
    "#ctOver{position:fixed;inset:0;z-index:9500;background:#000a;display:flex;align-items:center;justify-content:center;padding:14px}#ctOver.ctHide{display:none}" +
    "#ctBox{width:min(520px,100%);max-height:90vh;overflow:auto;background:#1b1410;border:1px solid #c9a45c;border-radius:8px;padding:20px 20px 16px;color:#e9dcc3;font:16px/1.45 'IM Fell English',Georgia,serif;box-shadow:0 14px 40px #000c}" +
    "#ctBox h3{margin:0 0 6px;font:700 13px Cinzel,Georgia,serif;letter-spacing:.3em;text-transform:uppercase;color:#c9a45c;text-align:center}" +
    "#ctBox .ctW{text-align:center;font:700 24px Cinzel,Georgia,serif;letter-spacing:.3em;color:#f1d98c;margin:8px 0 12px}" +
    "#ctBox p{margin:8px 0}#ctBox .ctSub{text-align:center;font-style:italic;opacity:.8}" +
    ".ctOpt{display:block;width:100%;text-align:left;margin:8px 0;padding:10px 14px;background:#2a1d14;border:1px solid #7a5a1e;border-radius:4px;color:#e9dcc3;font:16px Georgia,serif;cursor:pointer}.ctOpt:hover,.ctOpt:focus{background:#3a2a1c;border-color:#c9a45c;outline:none}" +
    ".ctOpt b{display:block;font:700 10px Cinzel,Georgia,serif;letter-spacing:.26em;text-transform:uppercase;color:#c9a45c;margin-bottom:2px}.ctOpt i{opacity:.65;font-size:13px}" +
    "#ctBox h3.ctBad{color:#e08a7a}#ctBox .ctBadW{color:#e9b8a0;text-decoration:line-through;text-decoration-color:#c0604a}" +
    ".ctPulse{font-weight:700;color:#8a5a00;animation:ctPulse 1.6s ease-in-out infinite}@keyframes ctPulse{0%,100%{text-shadow:0 0 0 #ffd76a00;color:#6b4300}50%{text-shadow:0 0 6px #ffd76a,0 0 14px #ffb300;color:#b36b00}}"+
    ".ctClue,.ctLog{font-family:Georgia,'Times New Roman',serif}.ctClue em,.ctLog em{font-style:italic}.ctClue{white-space:pre-line;margin:14px 0;padding:14px 16px;background:#e8d9b5;color:#2a1a0d;border-radius:4px;font-size:18px;line-height:1.5;box-shadow:inset 0 0 18px #8a5f2644}" +
    ".ctBtns{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:14px}.ctBtn{background:none;border:1px solid #c9a45c;color:#c9a45c;padding:7px 16px;font:13px Georgia,serif;border-radius:3px;cursor:pointer}.ctBtn:hover{background:#c9a45c22}.ctBtn.pri{background:#c9a45c;color:#1b1410}" +
    ".ctNb{margin:12px 0;padding:10px 14px;background:#f1e4c0;color:#2a1a0d;border-radius:4px;font:17px/1.6 'IM Fell English',Georgia,serif;box-shadow:inset 0 3px 8px #0005;max-height:40vh;overflow:auto}.ctNbL{white-space:pre-wrap;min-height:1.6em}.ctG{background:#bfe5b9;color:#1b5e20;font-weight:700;padding:0 3px;border-radius:3px}.ctR{background:#f2c0b8;color:#b3261e;font-weight:700;padding:0 3px;border-radius:3px}" +
    ".ctLog{margin:10px 0;padding:10px 12px;border-left:3px solid #7a5a1e;background:#0004}.ctLog small{display:block;opacity:.65;font:10px Cinzel,Georgia,serif;letter-spacing:.2em;text-transform:uppercase;color:#c9a45c;margin-bottom:3px}";
  document.head.appendChild(css);
  var over, box;
  var PEEK = null;   /* while set, the clue flows only record the clue they would give (used to build Dealer’s Choice); nothing is shown or spent */
  function open(build) {
    if (PEEK) return;
    if (!over) { over = document.createElement("div"); over.id = "ctOver"; over.className = "ctHide"; box = document.createElement("div"); box.id = "ctBox"; box.setAttribute("role", "dialog"); over.appendChild(box); document.body.appendChild(over); over.addEventListener("click", function (e) { if (e.target === over) close(); }); }
    box.innerHTML = ""; build(box); over.className = ""; var f = box.querySelector("button"); if (f) f.focus();
  }
  function close() { if (over) over.className = "ctHide"; }
  /* in a clue's text: *like this* is shown in italics, __like this__ is underlined */
  function rich(node, txt) { String(txt == null ? "" : txt).split(/(\*[^*]+\*|__[^_]+__)/).forEach(function (s) { if (!s) return; var m; if (s.length > 4 && s.slice(0, 2) === "__" && s.slice(-2) === "__") { m = document.createElement("u"); m.textContent = s.slice(2, -2); node.appendChild(m); } else if (s.length > 2 && s.charAt(0) === "*" && s.charAt(s.length - 1) === "*") { m = document.createElement("em"); m.textContent = s.slice(1, -1); node.appendChild(m); } else node.appendChild(document.createTextNode(s)); }); return node; }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function btn(txt, cls, fn) { var b = el("button", "ctBtn" + (cls ? " " + cls : ""), txt); b.type = "button"; b.onclick = fn; return b; }

  /* exchange(word, done): the player offers a seven-letter word spelled on a rack */
  /* tester back door: these seven notebook phrases (typed in capitals, followed by #) open the clue menu as if a valid seven-letter word had just been traded */
  var CHEATS = ["FREETRADERBEOWULF WAS HERE", "MAURICE CHEVALIER", "THE PASSWORD IS SWORDFISH", "HORSEFEATHERS", "RUFUS T. FIREFLY", "THE FAMOUS CAPTAIN SPAULDING", "HAIL HAIL FREEDONIA"];
  function cheat(p) { if (CHEATS.indexOf(p) < 0) return false; showMenu("A fair trade", p, "That is a good word. What would you like help with?", p, null, "Not now"); return true; }
  /* tile-trading penalties for the ranking: "farm" = a word too obscure to trade (word farming), once per word; "lock" = a trade tried during the cooldown, once per cooldown */
  var KSTK = "clueStrikes1";
  function strike(kind, key) {
    try { var o = jget(KSTK, { lock: 0, farm: 0, seen: [] }), id = kind + ":" + key; if (o.seen.indexOf(id) >= 0) return; o.seen.push(id); o[kind] = (o[kind] || 0) + 1; jset(KSTK, o); } catch (e) {}
  }
  function strikes() { var o = jget(KSTK, { lock: 0, farm: 0 }); return { lockouts: o.lock || 0, farming: o.farm || 0 }; }
  function exchange(word, done, mode) {
    word = String(word || "").toUpperCase();
    open(function (b) { b.appendChild(el("h3", 0, "Trading a word")); b.appendChild(el("div", "ctW", word)); b.appendChild(el("p", "ctSub", "Checking the dictionary…")); });
    loadWords().then(function (S) {
      if (word.length !== 7) return msg("A trade needs a word of exactly seven letters.");
      if (!S[word]) return msg("“" + word + "” is not in the Scrabble dictionary. Try another word.");
      if (words().indexOf(word) >= 0) return msg("You have already traded “" + word + "”. Spell a different word.");
      if ((S[word] - 1) < CFG.minCommon * 10 && CFG.alwaysAllow.indexOf(word) < 0) return strike("farm", word), msg("“" + word + "” is a real Scrabble word, but it is too obscure for this trade. Try a more everyday word.");
      var wait = cooldownLeft();
      if (wait > 0) return msg(coolTxt(wait), true, "Not just yet", true);
      var verdict = judgeTrade(word);
      if (verdict === "ten") return msg(coolTxt(cooldownLeft()), true, "Not just yet", true);
      var note = verdict === "warn" ? WARN_TXT : "";
      if (mode === "bank") return bankIt(word, done, note);
      showMenu("A fair trade", word, (note ? note + " " : "") + "That is a good word. What would you like help with?", word, done, "Not now");
    }).catch(function () { msg("The dictionary could not be loaded. Check your connection and try again."); });
    function msg(t, ok, title, live) { open(function (b) { var h = el("h3", ok ? 0 : "ctBad", title || (ok ? "Trading a word" : "Word not accepted")); b.appendChild(h); b.appendChild(el("div", "ctW" + (ok ? "" : " ctBadW"), word || "—")); var tp = el("p", "ctSub", t); b.appendChild(tp); if (live) { var iv = setInterval(function () { if (!document.body.contains(tp)) { clearInterval(iv); return; } var w2 = cooldownLeft(); if (w2 > 0) tp.textContent = coolTxt(w2); else { clearInterval(iv); tp.textContent = "Your next trade is ready. Close this and spell your word again."; } }, 1000); } if (!ok) b.appendChild(el("p", "ctSub", "Your tiles are untouched. Rearrange them and try again.")); b.appendChild(el("div", "ctBtns")).appendChild(btn("Back to my tiles", "pri", close)); }); }
  }
  function bankIt(word, done, note) {
    var w = words(); w.push(word); jset(KW, w); recordTrade(word); setCredits(credits() + 1);
    open(function (b) {
      b.appendChild(el("h3", 0, "Clue banked!"));
      if (note) b.appendChild(el("p", "ctSub", note));
      b.appendChild(el("p", "ctSub", "“" + word + "” has earned you ONE clue to use anytime."));
      b.appendChild(el("div", "ctBtns")).appendChild(btn("Back to room", "pri", function () { close(); if (done) done(); else { var r = document.getElementById("toRoom"); if (r && r.href) location.href = r.href; } }));
    });
  }
  /* spend the word (or one banked clue) and note the clue in the player's log */
  function commit(word, o) {
    if (word) { var w = words(); w.push(word); jset(KW, w); if (CHEATS.indexOf(word) < 0) recordTrade(word); } else setCredits(credits() - 1);
    var l = log(); l.push({ w: word || "(banked)", id: o.id, a: o.area, l: o.label || "Surprise", t: o.text, ts: Date.now() }); jset(KL, l); changed();
  }
  function choose(word, o, done) {
    if (PEEK) { PEEK.o = o || null; return; }
    if (!o) { close(); return; }
    var tk = taken(); if (tk.indexOf(o.id) < 0) { tk.push(o.id); jset(KT, tk); }
    commit(word, o);
    open(function (b) {
      b.appendChild(el("h3", 0, o.area)); if (o.label) b.appendChild(el("p", "ctSub", o.label));
      b.appendChild(rich(el("div", "ctClue"), o.text));
      var bt = el("div", "ctBtns"); b.appendChild(bt);
      if (!word && credits() > 0) bt.appendChild(btn("Spend another (" + credits() + " left)", 0, spend));
      bt.appendChild(btn("Thank you", "pri", function () { close(); if (done) done(); }));
    });
  }
  /* spend a banked clue: the topics are worked out now, from what the players have found and solved by this point */
  function spend() {
    if (credits() < 1) return showLog();
    showMenu("Spend a banked clue", null, credits() + " banked clue" + (credits() === 1 ? "" : "s") + ". What would you like help with?", null, null, "Not yet");
  }
  /* the menu: every area the player has opened, then Dealer's Choice. word = the traded word (null when spending a banked clue) */
  function entry(b, area, sub, fn) {
    var c = el("button", "ctOpt"); c.type = "button"; if (sub) c.appendChild(el("b", 0, sub)); c.appendChild(document.createTextNode(area)); c.onclick = fn; b.appendChild(c); return c;
  }
  function nothing(word, back, title) {
    if (PEEK) return;
    open(function (b) {
      b.appendChild(el("h3", 0, title || "Nothing to add yet"));
      b.appendChild(el("p", "ctSub", "There is nothing more to say about that right now. Look around a little more and ask again later. " + (word ? "Your word has not been spent." : "Your banked clue is safe.")));
      var bt = el("div", "ctBtns"); b.appendChild(bt); bt.appendChild(btn("Choose something else", "pri", back)); bt.appendChild(btn("Close", 0, close));
    });
  }
  function showMenu(title, shown, sub, word, done, cancelTxt) {
    var back = function () { showMenu(title, shown, sub, word, done, cancelTxt); };
    open(function (b) {
      b.appendChild(el("h3", 0, title));
      if (shown) b.appendChild(el("div", "ctW", shown));
      b.appendChild(el("p", "ctSub", sub));
      menuEntries().forEach(function (c) {
        entry(b, c.area, null, function () {
          if (c.custom) return c.custom(c, word, done, back);
          if (c.action) return askAction(c, word, done, back);
          if (c.items) return showItems(c, word, done, back);
          var o = offerOf(c); if (!o || !o.text) return nothing(word, back);
          choose(word, o, done);
        });
      });
      entry(b, "Dealer’s Choice", "Surprise me", function () {
        var o = dealerOffer(); if (!o) return nothing(word, back);
        choose(word, o, done);
      });
      var bt = el("div", "ctBtns"); b.appendChild(bt); bt.appendChild(btn(cancelTxt || "Not now", 0, close));
    });
  }
  /* an entry whose answer is not a line of text but an action: ask first, spend the clue only on Yes */
  function askAction(c, word, done, back) {
    var A = c.action;
    open(function (b) {
      b.appendChild(el("h3", 0, c.area)); b.appendChild(el("p", "ctSub", A.ask));
      var bt = el("div", "ctBtns"); b.appendChild(bt);
      bt.appendChild(btn(A.yes || "Yes", "pri", function () {
        if (A.before) A.before();
        var o = { id: c.id + "." + (A.repeat === false ? "1" : Date.now()), area: c.area, label: "", text: A.log };
        var tk = taken(); tk.push(o.id); jset(KT, tk);
        commit(word, o);
        if (!A.go) {   /* no page to open: show the answer here, with any [[pulsing]] word, and stay put */
          open(function (b2) {
            b2.appendChild(el("h3", 0, c.area)); var cl = el("div", "ctClue"); String(A.intro || A.log).split(/(\[\[[^\]]+\]\])/).forEach(function (x) {
              if (!x) return; if (x.slice(0, 2) === "[[") cl.appendChild(el("span", "ctPulse", x.slice(2, -2))); else cl.appendChild(document.createTextNode(x)); });
            b2.appendChild(cl); b2.appendChild(el("div", "ctBtns")).appendChild(btn("Thank you", "pri", function () { close(); if (done) done(); }));
          });
          return;
        }
        var go = function () { location.href = BASE + "../" + A.go; };
        if (A.intro) { open(function (b2) { b2.appendChild(el("h3", 0, c.area)); b2.appendChild(el("div", "ctClue", A.intro)); }); setTimeout(go, 2300); } else go();
      }));
      bt.appendChild(btn(A.no || "No", 0, back));
    });
  }

  /* ---------- the tasting tray: clues that read the player's notebook ----------
     The five tray items spell a letter each: butter A, honey B, sea salt C, water O ("eau"), tea T. In the right order they spell CABOT. */
  var KTC = "clueTrayChecked1", SEP = /[\s,;.\-\/&+]/g, TOK = /nacl|h2o|h20|[a-z]/gi;
  function nbText() { try { return (window.Notebook && window.Notebook.get()) || localStorage.getItem("escapeNotebook1") || ""; } catch (e) { return ""; } }
  function trayTry(line, off) {   /* is this stretch of a notebook line a tray answer (five letters/formulas in any order)? */
    var seg = line.slice(off);
    if (seg.replace(TOK, "").replace(SEP, "") !== "") return null;
    var toks = [], m; TOK.lastIndex = 0;
    while ((m = TOK.exec(seg))) { var u = m[0].toUpperCase(); if (u === "H20") u = "H2O"; toks.push({ u: u, start: off + m.index, end: off + m.index + m[0].length }); }
    if (toks.length !== 5) return null;
    var cnt = function (u) { return toks.filter(function (t) { return t.u === u; }).length; };
    if (cnt("A") !== 1 || cnt("B") !== 1 || cnt("T") !== 1) return null;
    var rest = toks.filter(function (t) { return ["A", "B", "T"].indexOf(t.u) < 0; }), salt, water;
    var isW = function (u) { return u === "O" || u === "U" || u === "W" || u === "H2O"; };
    var c = rest.filter(function (t) { return t.u === "C"; })[0], n = rest.filter(function (t) { return t.u === "NACL"; })[0];
    if (c && n) return null;
    if (c || n) { salt = c || n; water = rest.filter(function (t) { return t !== salt; })[0]; if (!isW(water.u)) return null; }
    else {
      if (!rest.every(function (t) { return isW(t.u); })) return null;
      var os = rest.filter(function (t) { return t.u === "O"; });
      if (!os.length) return null;
      salt = os[0]; water = rest.filter(function (t) { return t !== salt; })[0];
    }
    toks.forEach(function (t) { t.ok = (t === salt) ? t.u === "C" : (t === water) ? t.u === "O" : true; });
    var letters = toks.map(function (t) { return t.u; }).join("");
    return { toks: toks, saltSet: true, waterSet: true, saltOk: salt.u === "C", waterOk: water.u === "O", waterKind: water.u === "U" ? "U" : "W", ok: salt.u === "C" && water.u === "O", ordered: letters === "CABOT", norm: letters };
  }
  function trayParse() {
    var lines = nbText().split("\n"), best = null;
    lines.forEach(function (ln, i) {
      var offs = [0], k = Math.max(ln.lastIndexOf(":"), ln.lastIndexOf("=")); if (k >= 0) offs.push(k + 1);
      for (var j = 0; j < offs.length; j++) { var r = trayTry(ln, offs[j]); if (r) { r.line = i; best = r; break; } }
    });
    return best;
  }
  /* the Tasting Tray page: five notes, each with a box under it for one character (stored by tea/notes.html) */
  var TRN = [["butter", "What vitamin am I highest in?"], ["honey", "Who makes me?"], ["vial", "Comments tu m’appelles?"], ["jar", "What am I?"], ["salt", "Where do I come from?"]];
  function trayPage() {
    var o = jget("escapeTrayChars1", {}) || {}, toks = [], any = false;
    TRN.forEach(function (n) { var u = String(o[n[0]] || "").replace(/\s/g, "").toUpperCase(); if (u === "H20") u = "H2O"; if (u) any = true; toks.push({ id: n[0], label: n[1], u: u }); });
    if (!any) return null;
    var want = { butter: "A", honey: "B", vial: "O", jar: "T", salt: "C" };
    toks.forEach(function (t) { t.ok = t.u === want[t.id]; });
    var by = function (id) { return toks.filter(function (t) { return t.id === id; })[0]; }, sl = by("salt"), wa = by("vial");
    var full = toks.every(function (t) { return t.u; }), ok = full && toks.every(function (t) { return t.ok; });
    return { src: "page", toks: toks, saltSet: !!sl.u, waterSet: !!wa.u, saltOk: sl.ok, waterOk: wa.ok, waterKind: wa.u === "U" ? "U" : "W", ok: ok, ordered: ok,
             norm: "p:" + toks.map(function (t) { return t.u || "-"; }).join(",") };
  }
  /* the notes a check can read: the tray page, or a line of the notebook. If both exist the one that is right wins, else the notebook (the older way). */
  function trayAt() { var nb = trayParse(), pg = trayPage(); if (pg && pg.ok) return pg; return nb || pg; }
  function showNotes(c, at, done) {
    if (at.src === "page") {
      open(function (b) {
        b.appendChild(el("h3", 0, "Let’s see your notes"));
        var pgd = el("div", "ctNb");
        at.toks.forEach(function (t) { var d = el("div", "ctNbL"); d.appendChild(el("small", 0, t.label + "  ")); if (t.u) d.appendChild(el("span", t.ok ? "ctG" : "ctR", t.u)); else d.appendChild(document.createTextNode("\u2014")); pgd.appendChild(d); });
        b.appendChild(pgd);
        b.appendChild(el("p", "ctSub", "Green is right. Red is not."));
        b.appendChild(el("div", "ctBtns")).appendChild(btn("Thank you", "pri", function () { close(); if (done) done(); }));
      });
      return;
    }
    open(function (b) {
      b.appendChild(el("h3", 0, "Let’s see your notes"));
      var pg = el("div", "ctNb"), lines = nbText().split("\n");
      lines.forEach(function (ln, i) {
        var d = el("div", "ctNbL");
        if (i !== at.line) d.textContent = ln || "\u00a0";
        else { var pos = 0; at.toks.forEach(function (t) { if (t.start > pos) d.appendChild(document.createTextNode(ln.slice(pos, t.start))); d.appendChild(el("span", t.ok ? "ctG" : "ctR", ln.slice(t.start, t.end))); pos = t.end; }); if (pos < ln.length) d.appendChild(document.createTextNode(ln.slice(pos))); }
        pg.appendChild(d);
      });
      b.appendChild(pg);
      b.appendChild(el("p", "ctSub", "Green is right. Red is not."));
      b.appendChild(el("div", "ctBtns")).appendChild(btn("Thank you", "pri", function () { close(); if (done) done(); }));
    });
  }

  /* ---------- The books ---------- */
  var BKP = [
    { ok: /lets raise our glass(es)?\b/, lead: /raise our|\bglass(es)?\b/ },
    { ok: /\ba sight for sore eyes\b|\bsight for sore eyes\b/, lead: /sight for|sore eyes|\bsore\b/ },
    { ok: /sleep with the fish(es)?\b/, lead: /sleep with|\bfish(es)?\b/ },
    { ok: /stop and smell the roses?\b/, lead: /smell the|stop and|\broses?\b/ },
    { ok: /reach for the stars?\b/, lead: /reach for|\bstars?\b/ },
    { ok: /turn back the clocks?\b/, lead: /turn back|\bclocks?\b/ },
    { ok: /hark hear the bells?\b/, lead: /\bhark\b|hear the|\bbells?\b/ }
  ];
  function bnorm(v) { return String(v || "").toLowerCase().replace(/[\u2018\u2019']/g, "").replace(/[^a-z ]+/g, " ").replace(/\s+/g, " ").trim(); }
  /* the verdict on one attempt at phrase i; never spells out the phrase the player has not yet got */
  function bkVerdict(i, t) {
    if (i < 6) return (BKP[i].ok.test(t) || /^(glass(es)?|eyes|fish(es)?|roses?|stars?|clocks?)$/.test(t) && BKP[i].lead.test(t)) ? { ok: true, msg: "Correct." } : { ok: false, msg: "Close, but not quite right." };
    if (/\bhark hear the bells?\b/.test(t)) return { ok: true, msg: "Complete and correct." };
    var m = /\bhark hear the(?: (\w+))?/.exec(t);
    if (m) return m[1] ? { ok: false, msg: "The first three words, in that order, are right. The last word is not." } : { ok: false, msg: "That is the right sequence so far. But it needs one more word." };
    if (/\bhark\b/.test(t) && /\bhear\b/.test(t)) return { ok: false, msg: "Those words are in play, but not in the right order." };
    if (/\bhark the herald angels sing\b/.test(t)) return { ok: false, msg: "A lovely carol, but not the phrase these bookmarks spell. Perhaps another carol rings a bell?" };
    return { ok: false, msg: "Not the right sequence of words." };
  }
  function bkMarks() { var m = jget("escapeMarks1", []), seen = {}; return m.filter(function (x) { if (seen[x.id]) return false; seen[x.id] = 1; return true; }); }
  function bkAllBanked() { return bkMarks().length >= 21; }
  function bkGrouped() { var m = bkMarks(), n = {}; m.forEach(function (x) { if (x.sl) n[x.sl[0]] = (n[x.sl[0]] || 0) + 1; }); for (var i = 0; i < 7; i++) if (n[i] !== 3) return false; return m.length >= 21; }
  function bkBank() { var out = [], ans = jget("escapeMarkAns1", {}), tx = jget("escapeMarkTxt1", {}); for (var i = 0; i < 7; i++) { var t = bnorm(tx[i]); if (t || ans[i]) out.push({ i: i, text: tx[i] || "", t: t, done: !!ans[i] }); } return out; }
  function bkNotes() {
    var out = [];
    nbText().split("\n").forEach(function (ln) { var t = bnorm(ln); if (!t) return; for (var i = 0; i < 7; i++) if (BKP[i].ok.test(t) || BKP[i].lead.test(t)) { out.push({ i: i, text: ln.trim(), t: t }); break; } });
    return out;
  }
  function bkGlow(on) { if (PEEK) return; try { if (on) localStorage.setItem("clueBooksGlow1", "1"); else localStorage.removeItem("clueBooksGlow1"); } catch (e) {} bkApplyGlow(); }
  function bkApplyGlow() { var on = false; try { on = !!localStorage.getItem("clueBooksGlow1"); } catch (e) {} ["nbTab", "bmTab"].forEach(function (id) { var e = document.getElementById(id); if (e) e.classList[on ? "add" : "remove"]("ctGlow"); }); }
  (function () {
    var st = document.createElement("style"); st.textContent = "@keyframes ctGl{0%,100%{box-shadow:0 0 6px 1px #ffd76a88}50%{box-shadow:0 0 20px 6px #ffd76acc}}.ctGlow{animation:ctGl 1.8s ease-in-out infinite!important;border-color:#ffd76a!important}.ctVd{margin:6px 0;padding:8px 10px;border-radius:4px;background:#f1e4c0;color:#2a1a0d;text-align:left;font:16px/1.45 'IM Fell English',Georgia,serif}.ctVd q{font-style:italic}";
    document.head.appendChild(st); setInterval(bkApplyGlow, 1000);
  })();
  function bkShowCheck(c, done, back) {
    var attempts = [], bank = bkBank(), notes = bkNotes();
    bank.forEach(function (b) { var v = b.done ? { ok: true, msg: (b.i === 6 ? "Complete and correct." : "Correct.") } : bkVerdict(b.i, b.t); if (v.ok && !b.done) { var an = jget("escapeMarkAns1", {}); an[b.i] = true; jset("escapeMarkAns1", an); } attempts.push({ src: "Bookmark bank", text: b.text || "(solved)", v: v }); });
    notes.forEach(function (n) { attempts.push({ src: "Notebook", text: n.text, v: bkVerdict(n.i, n.t) }); });
    open(function (b) {
      b.appendChild(el("h3", 0, "Let’s see your work"));
      attempts.forEach(function (a) {
        var d = el("div", "ctVd"); d.appendChild(el("small", 0, a.src + ": "));
        d.appendChild(el("span", a.v.ok ? "ctG" : "ctR", "“" + a.text + "”")); d.appendChild(el("div", 0, a.v.msg)); b.appendChild(d);
      });
      b.appendChild(el("p", "ctSub", "Green is right. Red is not."));
      b.appendChild(el("div", "ctBtns")).appendChild(btn("Thank you", "pri", function () { close(); if (done) done(); }));
    });
  }
  function booksFlow(c, word, done, back) {
    var tk = taken(), cl = function (id, text) { return { id: id, area: c.area, label: "", text: text }; };
    var S = test("seenre:^shelf/#book_l_oldbook_open"), M = test("seen:shelf/#moby_open");
    if (!S) {
      var o = M ? cl("books.moby", "Never judge a book by its cover. Most contain stories; some contain secrets. I see you’ve found one of my tricky little books. But have you found them all?") : (tk.indexOf("books.start") >= 0 ? cl("books.secrets", "Never judge a book by its cover. Most contain stories; some contain secrets. I wonder what these ones hold.") : cl("books.start", "There’s nothing like cracking open a good book—but have you opened them *all*?"));
      if (tk.indexOf(o.id) >= 0) return nothing(word, back);
      return choose(word, o, done);
    }
    var banked = bkAllBanked(), grouped = banked && bkGrouped();
    var bank = bkBank(), done2 = bank.filter(function (b) { return b.done || b.t; }).length;
    var checkable = banked && (done2 >= 2 || bkNotes().length >= 1);
    /* the “where does this go” clue is only for a player who has not yet typed anything like a phrase or its last word (hark, bells, a song title) into the bank boxes or the notebook */
    var started = bank.some(function (b) { return b.done || BKP.some(function (p) { return p.ok.test(b.t) || p.lead.test(b.t); }); }) || bkNotes().length >= 1;
    var more = grouped && !started && tk.indexOf("books.sort") < 0;
    if (!checkable && !more) {
      if (M && tk.indexOf("books.moby") < 0) return choose(word, cl("books.moby", "Never judge a book by its cover. Most contain stories; some contain secrets. I see you’ve found one of my tricky little books. But have you found them all?"), done);
      return nothing(word, back);
    }
    var sortClue = cl("books.sort", "It seems you’ve read everything on my shelves. But what to do with all you’ve learned? Research without reason is like a song without a singer. Let’s make sure we know where this one goes.");
    if (!checkable) return choose(word, sortClue, done);
    bkGlow(true);
    open(function (b) {
      b.appendChild(el("h3", 0, c.area)); b.appendChild(el("p", "ctSub", "Check notes?"));
      var bt = el("div", "ctBtns"); b.appendChild(bt);
      bt.appendChild(btn("Yes, check my notes", "pri", function () {
        commit(word, { id: "books.check." + Date.now(), area: c.area, label: "", text: "I checked your work on the books: the notes in your bookmark bank and notebook." });
        bkGlow(false); bkShowCheck(c, done, back);
      }));
      if (more) bt.appendChild(btn("Another clue instead", 0, function () { choose(word, sortClue, done); }));
      bt.appendChild(btn("No, not now", 0, back));
    });
  }

  /* ---------- The music boxes: notes about the three songs ---------- */
  var SGO = [
    { re: /\bover the rainbow\b/, full: true }, { re: /\bwish upon a star\b/, full: true }, { re: /\bask of you\b/, full: true }];
  function songVerdict(t) {
    if (SGO.some(function (g) { return g.re.test(t); })) return { ok: true, m: "Correct. That is one of the songs in the music boxes." };
    if (/\bmusic of the night\b|\bphantom\b/.test(t)) return { ok: true, m: "Close enough! It’s “All I Ask of You” from “Phantom of the Opera.”" };
    if (/\bdisney\b/.test(t)) return { ok: false, m: "Sorry. Have to be more specific." };
    return { ok: false, m: "On the right track, but not the whole title." };
  }
  function songRows() {
    var out = []; nbText().split("\n").forEach(function (ln) { var t = bnorm(ln); if (!t) return;
      if (/\brainbow\b|\bwish upon\b|\bwhen you wish\b|\bask of you\b|\bmusic of the night\b|\bphantom\b|\bdisney\b/.test(t)) out.push({ text: ln.trim(), v: songVerdict(t) }); });
    return out;
  }
  function songsShow() {
    var heard = test("flag:song1") || test("flag:song2") || test("flag:song3"), all = test("flag:songId1") && test("flag:songId2") && test("flag:songId3");
    return heard && !all && songRows().length > 0;
  }
  function songsFlow(c, word, done, back) {
    if (!songRows().length) return nothing(word, back);
    open(function (b) {
      b.appendChild(el("h3", 0, c.area)); b.appendChild(el("p", "ctSub", "Check notes?"));
      var bt = el("div", "ctBtns"); b.appendChild(bt);
      bt.appendChild(btn("Check notes", "pri", function () {
        commit(word, { id: "songs.check." + Date.now(), area: c.area, label: "", text: "I checked your notes on the music boxes." });
        open(function (b2) {
          b2.appendChild(el("h3", 0, "Let’s see your notes"));
          songRows().forEach(function (r) { var d = el("div", "ctVd"); d.appendChild(el("span", r.v.ok ? "ctG" : "ctR", "“" + r.text + "”")); d.appendChild(el("div", 0, r.v.m)); b2.appendChild(d); });
          b2.appendChild(el("p", "ctSub", "Green is right. Red is not."));
          b2.appendChild(el("div", "ctBtns")).appendChild(btn("Thank you", "pri", function () { close(); if (done) done(); }));
        });
      }));
      bt.appendChild(btn("Not now", 0, back));
    });
  }

  /* ---------- The star chart: the one constellation that only shows under the UV light ---------- */
  var KSTAR = "clueStarChecked1";
  function starName() { try { if (window.TileBank && TileBank.uvConst) return TileBank.uvConst(); var n = localStorage.getItem("escapeUvConst1") || ""; if (n) return n; } catch (e) {} return "Sextans"; }
  function starTok(t, w) { var lim = w.length <= 4 ? 0 : w.length <= 6 ? 1 : 2; return t.split(" ").some(function (x) { return x.length >= 3 && Math.abs(x.length - w.length) <= lim && lev(x, w) <= lim; }); }
  function starHit(t, name) {
    var n = name.toLowerCase(), parts = n.split(" "), lim = n.length <= 6 ? 1 : 2;
    if (parts.length > 1) return parts[0] === "corona" ? starTok(t, parts[1]) : parts.every(function (w) { return starTok(t, w); });  /* Corona Borealis / Australis: the second word is enough; Leo Minor needs both */
    return t.split(" ").some(function (w) { return w.length >= 4 && Math.abs(w.length - n.length) <= lim && lev(w, n) <= lim; });
  }
  /* the notebook lines that name the hidden constellation, and the lines that belong to the Go board's stars */
  function starNotes() { var nm = starName(), out = []; nbText().split("\n").forEach(function (ln) { var t = bnorm(ln); if (t && starHit(t, nm)) out.push(ln.trim()); }); return out; }
  function starGoNotes() { var nm = starName(); return gobgNotes().filter(function (n) { return ["ursa", "bear", "dipper", "const"].indexOf(n.k) >= 0 && !starHit(bnorm(n.text), nm); }); }
  function starKey() { return starNotes().length ? (starGoNotes().length ? "2" : "1") : ""; }
  function starsShow() { return test("item:uv-light") && test("flag:uvStars"); }
  function starsFlow(c, word, done, back) {
    var sk = starKey(), cl = function (id, text) { return { id: id, area: c.area, label: "", text: text }; };
    if (!sk) {
      if (tk("stars.found")) return nothing(word, back);
      return choose(word, cl("stars.found", "Looks like you’ve found the right stars. I wonder where they go\u2026"), done);
    }
    if (jget(KSTAR, []).indexOf(sk) >= 0) return nothing(word, back);
    open(function (b) {
      b.appendChild(el("h3", 0, c.area)); b.appendChild(el("p", "ctSub", "I see you’ve been stargazing. Would you like me to check your notes?"));
      var bt = el("div", "ctBtns"); b.appendChild(bt);
      bt.appendChild(btn("Check notes", "pri", function () {
        var ck = jget(KSTAR, []); ck.push(sk); jset(KSTAR, ck);
        commit(word, { id: "stars.check." + Date.now(), area: c.area, label: "", text: "I checked your notes on the star chart." });
        var two = sk === "2";
        open(function (b2) {
          b2.appendChild(el("h3", 0, "Let’s see your notes"));
          if (two) b2.appendChild(el("p", "ctSub", "Looks like you have two different puzzles in play here."));
          starNotes().forEach(function (ln) {
            var d = el("div", "ctVd"); d.appendChild(el("span", "ctG", "“" + ln + "”"));
            var m = el("div", 0); if (two) { m.appendChild(document.createTextNode("This is correct\u2014for ")); m.appendChild(el("em", 0, "one")); m.appendChild(document.createTextNode(" puzzle.")); } else m.textContent = "You have all you need from the star chart.";
            d.appendChild(m); b2.appendChild(d);
          });
          b2.appendChild(el("p", "ctSub", "Green is right. Red is not."));
          b2.appendChild(el("div", "ctBtns")).appendChild(btn("Thank you", "pri", function () { close(); if (done) done(); }));
        });
      }));
      bt.appendChild(btn("Not now", 0, back));
    });
  }

  /* ---------- The chess board: notes on the squares ----------
     Two knights stand at the ready on E7 and A3. The kings they would take sit on G8 and B1, so those are the squares the knights would land on. */
  var KCHK = "clueChessChecked1", CH_READY = ["E7", "A3"], CH_KILL = ["G8", "B1"];
  function chessSquares() {
    var found = [], other = [];
    nbText().split("\n").forEach(function (ln) {
      var re = /(?:^|[^a-z0-9])(?:[nk]x?)?([a-h])\s?([1-8])(?![a-z0-9])/gi, m;
      while ((m = re.exec(ln))) { var sq = (m[1] + m[2]).toUpperCase(); if (CH_READY.indexOf(sq) >= 0 || CH_KILL.indexOf(sq) >= 0) { if (found.indexOf(sq) < 0) found.push(sq); } else if (other.indexOf(sq) < 0) other.push(sq); re.lastIndex = m.index + m[0].length - 1; }
    });
    return { found: found, other: other };
  }
  /* an unchecked state of the player's chess notes ("" if there is nothing to check, or it has been checked) */
  function chessKey() { var q = chessSquares(); if (!q.found.length) return ""; var k = q.found.slice().sort().join(",") + "|" + q.other.slice().sort().join(","); return jget(KCHK, []).indexOf(k) >= 0 ? "" : k; }
  function chessFlow(c, word, done, back) {
    var key = chessKey(), o = null;
    if (PEEK || !key) return choosePhase(chessClue(), word, done, back);
    try { o = chessClue(); } catch (e) {}
    open(function (b) {
      b.appendChild(el("h3", 0, c.area)); b.appendChild(el("p", "ctSub", "I see you’ve been planning your next move. Would you like me to check your notes?"));
      var bt = el("div", "ctBtns"); b.appendChild(bt);
      bt.appendChild(btn("Check notes", "pri", function () {
        var ck = jget(KCHK, []); ck.push(key); jset(KCHK, ck);
        commit(word, { id: "chess.check." + Date.now(), area: c.area, label: "", text: "I checked your notes on the chess board." });
        var q = chessSquares();
        open(function (b2) {
          b2.appendChild(el("h3", 0, "Let’s see your notes"));
          q.found.forEach(function (sq) {
            var d = el("div", "ctVd"); d.appendChild(el("span", "ctG", sq));
            d.appendChild(el("div", 0, CH_READY.indexOf(sq) >= 0 ? "Correct. A knight stands at the ready here." : "Correct. A knight would sit here if it killed a king.")); b2.appendChild(d);
          });
          q.other.forEach(function (sq) { var d = el("div", "ctVd"); d.appendChild(el("span", "ctR", sq)); d.appendChild(el("div", 0, "No knight stands here, and no king falls here.")); b2.appendChild(d); });
          b2.appendChild(el("p", "ctSub", "Green is right. Red is not."));
          b2.appendChild(el("div", "ctBtns")).appendChild(btn("Thank you", "pri", function () { close(); if (done) done(); }));
        });
      }));
      if (o && o.text) bt.appendChild(btn("Another clue instead", 0, function () { choose(word, o, done); }));
      bt.appendChild(btn("Not now", 0, back));
    });
  }

  /* ---------- The playing cards ---------- */
  function cardsFlow(c, word, done, back) {
    var lv = Math.min(5, +jget("deckLv1", 0) || 0), tk = taken(), cl = function (id, text) { return { id: id, area: c.area, label: "", text: text }; };
    var picks = jget("deckPicks1", []).filter(function (p) { return p.lv === lv; }), o = null;
    if (lv === 0) {
      o = test("seenre:^p1n/#(tree|hl[123]|arms|pback|pbarms)")
        ? cl("cards.arms1", "A ‘coat of arms’? I think I’ve seen one of those somewhere…")
        : cl("cards.arms0", "A ‘coat of arms’? I wonder where one would find such a thing...");
    } else if (lv === 1) {
      o = cl("cards.branches", "*‘Branches…’* I wonder if we’re looking for a ‘tree’ of some sort…but what sort of tree?");
    } else if (lv === 2) {
      var pip = picks.some(function (p) { return p.s === "\u2665" && "JQK".indexOf(p.r) < 0; });
      if (!test("seen:scroll/")) o = cl("cards.hist0", "I do *declare*! Sounds like we may have to do some studying of our own. Can’t afford to break *concentration*.");
      else if (pip) o = cl("cards.hist2", "Do you have the right number? Might be worth a recount.");
      else o = cl("cards.hist1", "I see you’re a fan of history. So few young scholars today are. I wonder: how many graduating hearts beat for history today—History and History alone?");
    } else if (lv === 3) {
      if (picks.some(function (p) { return p.s === "\u2663" && ["5", "6", "8", "9", "10"].indexOf(p.r) >= 0; })) o = cl("cards.hand2", "Might be worth a recount. (*Full* name only, please.)");
      else o = cl("cards.hand1", "A coat of arms, a family tree, a university legacy…this guy sure likes to put his __signature__ on things!");
    } else if (lv === 4) {
      o = cl("cards.game", "This hand would be a bust in blackjack, but that doesn’t appear to be the game we’re playing. What card begins one game—and in this case—ends another?");
    }
    if (!o || tk.indexOf(o.id) >= 0) return nothing(word, back);
    return choose(word, o, done);
  }

  /* ---------- The Go + Backgammon table ---------- */
  var CONST = ["orion","cassiopeia","cygnus","delphinus","leo","taurus","scorpius","scorpio","aquila","pegasus","andromeda","perseus","lyra","gemini","cancer","virgo","libra","sagittarius","capricornus","capricorn","aquarius","pisces","aries","hercules","draco","bootes","auriga","cepheus","ophiuchus","centaurus","crux","hydra","cetus","eridanus","corvus","lupus","lynx","vela","carina","puppis","phoenix","pavo","grus","tucana","dorado","volans","sagitta","lepus","columba","canis","serpens","pyxis","antlia","aquarius","triangulum","cassiopea","cepheus","monoceros","camelopardalis"];
  function lev(a, b) { var m = a.length, n = b.length, d = [], i, j; for (i = 0; i <= m; i++) d[i] = [i]; for (j = 1; j <= n; j++) d[0][j] = j; for (i = 1; i <= m; i++) for (j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[m][n]; }
  function isConst(w) { if (w.length < 3) return false; return CONST.some(function (n) { var lim = n.length <= 4 ? 0 : n.length <= 7 ? 1 : 2; return Math.abs(n.length - w.length) <= lim && lev(n, w) <= lim; }); }
  /* what a line of the notebook is about: the first match of ursa / bear / dipper / tiger / "wenggit" / another constellation */
  function gobgKind(line) {
    var t = bnorm(line); if (!t) return "";
    if (/\bw[eao]n?[nm]?g{1,2}[iy]t+\b|\bweng\s*g?it\b/.test(t)) return "weng";
    if (/\bur+s[aeo]+h?\b|\bursa\s*(major|minor)\b/.test(t)) return "ursa";
    if (/\b(bears?|baers?|bearrs?|beares?|beras?)\b/.test(t)) return "bear";
    if (/\bd[iy]p+[ae]?rs?\b|\bdipp+e+rs?\b/.test(t)) return "dipper";
    if (/\b(tigers?|tigres?|tigger|tigr|tiegers?|tigars?|tigerr)\b/.test(t)) return "tiger";
    var ws = t.split(" "); for (var i = 0; i < ws.length; i++) if (isConst(ws[i])) return "const";
    return "";
  }
  /* the notes a check can say something about: the Go board only answers about the stars (not tigers or “wenggit”) */
  function gobgRows(kind) { return gobgNotes().filter(function (n) { return kind === "bg" || ["ursa", "bear", "dipper", "const"].indexOf(n.k) >= 0; }); }
  function gobgNotes() { var out = []; nbText().split("\n").forEach(function (ln) { var k = gobgKind(ln); if (k) out.push({ text: ln.trim(), k: k }); }); return out; }
  function wtState() { var o = jget("bottle-v3", {}) || {}, w = (o.seq && o.seq.winthrop) || {}, all2 = (o.s || []).indexOf(2) >= 0; return { A: !!w.A || all2, B: !!w.B || all2, C: !!w.C || all2 }; }
  var BGV = { ok: "The pips do spell out ‘Tiger’.", weng: "It seems a change in perspective might be wise. Are you sure you’re reading the right side?", other: "That isn’t something the pips on this board spell." },
      GOV = { dipper: "It appears you have the right stars. But a reference book may help you track the answer you seek.", ursa: "You’ve got the right stars. But what are you tracking?", const: "A formidable beast, but not the right stars." };
  function gobgShowCheck(kind, done) {
    var rows = gobgRows(kind).map(function (n) {
      var v;
      if (kind === "bg") v = n.k === "tiger" ? { ok: true, m: BGV.ok } : n.k === "weng" ? { ok: false, m: BGV.weng } : { ok: false, m: BGV.other };
      else v = (n.k === "ursa" || n.k === "bear") ? { ok: true, m: GOV.ursa } : n.k === "dipper" ? { ok: true, m: GOV.dipper } : { ok: false, m: GOV.const };
      return { text: n.text, v: v };
    });
    open(function (b) {
      b.appendChild(el("h3", 0, "Let’s see your notes"));
      rows.forEach(function (r) { var d = el("div", "ctVd"); d.appendChild(el("span", r.v.ok ? "ctG" : "ctR", "“" + r.text + "”")); d.appendChild(el("div", 0, r.v.m)); b.appendChild(d); });
      b.appendChild(el("p", "ctSub", "Green is right. Red is not."));
      b.appendChild(el("div", "ctBtns")).appendChild(btn("Thank you", "pri", function () { close(); if (done) done(); }));
    });
  }
  function gobgFlow(c, word, done, back) {
    var tk = taken(), cl = function (id, text) { return { id: id, area: c.area, label: "", text: text }; }, w = wtState(), o = null;
    if (!(test("flag:bgn:flipped") && test("flag:bgn:qr"))) o = cl("gobg.coaster", "Don’t be a pig—use a coaster!");
    else if (w.A && w.B && !w.C) o = cl("gobg.lions", "Hint: this is the only animal that can be found on *three* different Harvard House crests");
    else if (tk.indexOf("gobg.hands") < 0) o = cl("gobg.hands", "Go ahead, use your hands. These stones won’t bite…but their answers might.");
    else o = cl("gobg.two", "Two games, two answers. But which *‘beasts in the night’*? ");
    if (tk.indexOf(o.id) >= 0) return nothing(word, back);
    return choose(word, o, done);
  }
  function goBgFlow(c, word, done, back, kind) {
    var tk = taken(), cl = function (id, text) { return { id: id, area: c.area, label: "", text: text }; };
    if (gobgRows(kind).length) {
      open(function (b) {
        b.appendChild(el("h3", 0, c.area)); b.appendChild(el("p", "ctSub", "It appears you’ve got some notes there. Might I see them?"));
        var bt = el("div", "ctBtns"); b.appendChild(bt);
        bt.appendChild(btn("Check notes", "pri", function () {
          commit(word, { id: kind + ".check." + Date.now(), area: c.area, label: "", text: "I checked your notes on the " + (kind === "go" ? "Go board" : "backgammon board") + "." });
          gobgShowCheck(kind, done);
        }));
        bt.appendChild(btn("Not now", 0, back));
      });
      return;
    }
    var moved = false; try { moved = (jget("goSweep2", []) || []).some(function (v) { return v; }); } catch (e) {}
    var o = (kind === "go" && moved) ? cl("go.write", "Personally, I’ve always found it helpful to write down whatever I see. Then, I can check my work—or someone else might.") : cl(kind + ".hands", "Go ahead, use your hands. These stones won’t bite…but their answers might.");
    if (tk.indexOf(o.id) >= 0) return nothing(word, back);
    return choose(word, o, done);
  }
  function trayFlow(c, word, done, back) {
    var at = trayAt(), cl = function (id, text) { return { id: id, area: c.area, label: "", text: text }; }, tk = taken();
    if (!at) {
      if (tk.indexOf("tray.nudge") >= 0) return nothing(word, back);
      return choose(word, cl("tray.nudge", "I find it helps to take notes during a tasting. Perhaps then I might take a peek at yours."), done);
    }
    if (at.ok) {
      var id = at.ordered ? "tray.cabot" : "tray.order";
      if (tk.indexOf(id) >= 0) return nothing(word, back);
      return choose(word, cl(id, at.ordered ? "Well done, you have excellent taste. But does it extend to *art* as well as food?" : "Right letters, but let’s get this House in order."), done);
    }
    var checked = jget(KTC, []);
    if (checked.indexOf(at.norm) < 0) {
      open(function (b) {
        b.appendChild(el("h3", 0, c.area)); b.appendChild(el("p", "ctSub", "Check notes?"));
        var bt = el("div", "ctBtns"); b.appendChild(bt);
        bt.appendChild(btn("Check notes", "pri", function () {
          checked.push(at.norm); jset(KTC, checked);
          commit(word, { id: "tray.check." + Date.now(), area: c.area, label: "", text: "I checked your notes on the tray: " + at.toks.map(function (t) { return t.u || "-"; }).join(" ") + "." });
          showNotes(c, at, done);
        }));
        bt.appendChild(btn("Not now", 0, back));
      });
      return;
    }
    var opts = [];
    if (at.saltSet && !at.saltOk && tk.indexOf("tray.salt") < 0) opts.push({ q: "Clue for the salt?", o: cl("tray.salt", "I love a pinch of coarse, briny salt. But where does it come from?") });
    if (at.waterSet && !at.waterOk) { var wid = at.waterKind === "U" ? "tray.waterU" : "tray.waterW"; if (tk.indexOf(wid) < 0) opts.push({ q: "Clue for the water?", o: cl(wid, at.waterKind === "U" ? "How does one pronounce *eau* as in *eau de parfum*?" : "You’ve identified ‘water’ in English. But why is the clue in French?") }); }
    if (!opts.length) return nothing(word, back);
    if (opts.length === 1 || (at.saltOk || at.waterOk)) return choose(word, opts[0].o, done);
    open(function (b) {
      b.appendChild(el("h3", 0, c.area)); b.appendChild(el("p", "ctSub", "Which would you like a clue for?"));
      opts.forEach(function (x) { entry(b, x.q, null, function () { choose(word, x.o, done); }); });
      b.appendChild(el("div", "ctBtns")).appendChild(btn("Not now", 0, back));
    });
  }
  /* ---------- The zodiac lock: a word, plus six other creatures found in the room, buys the glowing tags ---------- */
  var ZL_ASK = "Care for help with this one? Happy to do it. Just give me your word…",
      ZL_TXT = "Excellent. But this is a big ask and what awaits is a big prize. To help you with this lock, you must help me.\n\nThe lock you seek to crack features 12 creatures, half of which have been spelled out in this room, half of which, have not.\n\nBut they are not the only creatures among us.\n\nName SIX more animals you can find in this room. They need not be spelled out; just their picture is fine. Any animals NOT featured on the Zodiac lock will do.",
      ZL_DONE = "Excellent. Sure enough, six animals that appear on this lock still remain on the loose. But I’ve tagged them throughout this room. Should be easy enough to find them…if you know where to [[look]].",
      ZL_LOCK = "rat ox oxen tiger rabbit hare bunny dragon snake serpent horse goat sheep lamb ram ewe kid monkey rooster cock cockerel pig hog swine luci lucifer puppy pup hound canine".split(" "),
      ZL_OK = ("lion bear whale bird bullfinch finch raven crow owl eagle hawk falcon dove swan goose duck hen chicken peacock pelican stork crane heron gull seagull parrot sparrow robin swallow turkey " +
        "turtle tortoise elephant oyster mouse cat deer fish trout cod salmon shark dolphin lobster crab shrimp snail slug bee wasp ant butterfly moth spider fly beetle ladybug dragonfly " +
        "fox wolf unicorn griffin gryphon phoenix cow bull sheep lamb camel giraffe zebra leopard panther jaguar cheetah lynx boar squirrel ermine stoat weasel beaver otter seal walrus bat frog toad lizard crocodile alligator " +
        "kangaroo koala panda gorilla ape donkey mule llama antelope bison buffalo moose elk hedgehog badger mole rhino hippo penguin octopus squid jellyfish eel worm").split(" "),
      ZL_SYN = { mice: "mouse", geese: "goose", stag: "deer", hart: "deer", doe: "deer", buck: "deer", kitten: "cat", kitty: "cat", lambs: "sheep", gryphon: "griffin", seagull: "gull", ladybird: "ladybug", oxen: "ox" };
  /* the animals that appear in the room (reference sheets do not count); any six of them, in any order. Sparrow is NOT accepted for bullfinch. */
  var ZL_ROOM = { elephant: "elephant", whale: "whale", "sperm whale": "whale", raven: "raven", crow: "raven", bullfinch: "bullfinch", "eurasian bullfinch": "bullfinch", lion: "lion", eagle: "eagle", aquila: "eagle", fish: "fish", turtle: "turtle", stag: "stag", bear: "bear" };
  /* where the player has seen each accepted animal: thumbnails in clues/th/ (shown beside a locked-in answer) */
  var ZL_TH = { fish: ["fish_seal", "fish_bm"], eagle: ["aquila"], raven: ["raven"], elephant: ["elephant"], turtle: ["tortoise", "turtle"], bullfinch: ["bullfinch"], whale: ["whale"], lion: ["lion_seal", "lion_chest"], bear: ["bear"], stag: ["stag_seal"] }, ZL_KL = "ctZlLocked1";
  function zlNorm(s) {
    var w = String(s || "").toLowerCase().replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim().replace(/^(a|an|the) /, "");
    if (!w) return { k: "empty" };
    var cand = [w]; if (/ies$/.test(w)) cand.push(w.slice(0, -3) + "y"); if (/es$/.test(w)) cand.push(w.slice(0, -2)); if (/s$/.test(w)) cand.push(w.slice(0, -1));
    if (/\bluci/.test(w)) return { k: "luci" };
    if (/^tortoises?$/.test(w)) return { k: "tortoise" };
    if (cand.indexOf("bird") >= 0) return { k: "bird" };
    if (cand.some(function (x) { return /^(dog|puppy|pup|hound|canine)$/.test(x); })) return { k: "dog" };
    for (var i = 0; i < cand.length; i++) if (ZL_LOCK.indexOf(cand[i]) >= 0) return { k: "lock" };
    for (i = 0; i < cand.length; i++) { var x = ZL_ROOM[cand[i]]; if (x) return { k: "ok", id: x }; }
    return { k: "unknown" };
  }
  function zlockFlow(c, word, done, back) {
    if (PEEK) return;
    var title = function (b) { b.appendChild(el("h3", 0, c.area)); };
    open(function (b) {
      title(b); b.appendChild(el("p", "ctSub", ZL_ASK));
      var bt = el("div", "ctBtns"); b.appendChild(bt);
      bt.appendChild(btn("Exchange word for help with zodiac lock", "pri", intro));
      bt.appendChild(btn("Not now", 0, back));
    });
    function intro() {
      open(function (b) {
        title(b); var zc = el("div", "ctClue"); ZL_TXT.split("\n\n").forEach(function (para, k) { var pp = el("p", 0); pp.style.margin = k ? "12px 0 0" : "0"; rich(pp, para); zc.appendChild(pp); }); b.appendChild(zc);
        var bt = el("div", "ctBtns"); b.appendChild(bt);
        bt.appendChild(btn("Continue", "pri", function () { form(); }));
        bt.appendChild(btn("Not now", 0, back));
      });
    }
    function form(saved) {
      open(function (b) {
        title(b);  var p2 = el("p", "ctSub"); p2.appendChild(document.createTextNode("Name SIX of these animals\u2014any that appear in this room but not on the Zodiac Lock\u2014and I\u2019ll trade them for ")); var u2 = document.createElement("u"); u2.textContent = "the six that you seek"; p2.appendChild(u2); p2.appendChild(document.createTextNode("\u2026")); b.appendChild(p2);
        var box = el("div", 0), ins = [], msgs = [], tms = [], locked = jget(ZL_KL, []);
        box.style.cssText = "margin:10px 0 4px";
        function lockRow(i, id) {
          var x = ins[i]; x.readOnly = true; x.setAttribute("data-id", id);
          x.style.background = "#c9a45c"; x.style.color = "#1b1410"; x.style.borderColor = "#c9a45c"; x.style.fontWeight = "bold"; x.style.cursor = "default";
          var th = x.parentNode.querySelector(".zlTh"); th.innerHTML = "";
          (ZL_TH[id] || []).forEach(function (n) { var im = document.createElement("img"); im.src = BASE + "th/" + n + ".jpg"; im.alt = ""; im.title = "Where you\u2019ve seen it"; im.style.cssText = "width:40px;height:30px;object-fit:cover;border:1px solid #c9a45c;border-radius:2px;margin-left:5px"; th.appendChild(im); });
          msgs[i].textContent = "";
        }
        for (var i = 0; i < 6; i++) {
          var row = el("div", 0); row.style.cssText = "display:flex;align-items:center;justify-content:center;margin:6px auto 0;width:100%";
          var inp = el("input"); inp.type = "text"; inp.maxLength = 30; inp.placeholder = "Creature " + (i + 1); inp.autocomplete = "off"; inp.spellcheck = false;
          inp.style.cssText = "display:block;width:280px;max-width:70%;box-sizing:border-box;text-align:center;padding:6px 8px;font:16px Georgia,serif;background:#120d09;color:#e9dcc3;border:1px solid #c9a45c;border-radius:3px";
          if (saved && saved[i]) inp.value = saved[i];
          var thw = el("span", "zlTh"); thw.style.cssText = "display:inline-flex;min-width:92px;justify-content:flex-start;flex:none";
          row.appendChild(inp); row.appendChild(thw);
          var m = el("div", "ctSub"); m.style.cssText = "margin:2px 0 0;min-height:0;font-size:13px;color:#e58a7a;text-align:center;transition:opacity 1.5s";
          box.appendChild(row); box.appendChild(m); ins.push(inp); msgs.push(m); tms.push(0);
        }
        locked.forEach(function (L, k) { if (k < 6 && L && L.id) { ins[k].value = L.v; lockRow(k, L.id); } });
        b.appendChild(box);
        /* the extra hint: it opens into the space under the last box, and its button joins the others three minutes after the player first sees this form */
        var hint = el("p", "ctSub"); hint.style.cssText = "display:none;margin:12px 0 4px";
        hint.appendChild(document.createTextNode("Of the TEN animals we will accept,")); hint.appendChild(document.createElement("br")); hint.appendChild(document.createTextNode("4 come by land, 2 by sea, 3 by air, and one\u2026ambiguously."));
        b.appendChild(hint);
        var bt = el("div", "ctBtns"); b.appendChild(bt);
        var go = function () {
          var seen = {}, ok = true, lk = [];
          ins.forEach(function (x, i) { if (x.readOnly) seen[x.getAttribute("data-id")] = 1; });
          ins.forEach(function (x, i) {
            if (x.readOnly) return;
            var r = zlNorm(x.value), t = "";
            clearTimeout(tms[i]); msgs[i].style.opacity = "1";
            if (r.k === "bird") { x.value = ""; x.placeholder = "Be more specific"; msgs[i].textContent = ""; ok = false; return; }
            if (r.k === "tortoise") t = "What\u2019s another word for \u2018tortoise\u2019?";
            else if (r.k === "luci") t = "Nice try, but Luci is not a creature; she is The Baby.";
            else if (r.k === "dog") t = "\u2018Dog\u2019 is an option on the zodiac lock. We\u2019re looking for animals that appear in this room, but not on that lock.";
            else if (r.k === "empty") t = "Please name a creature.";
            else if (r.k === "lock") t = "This creature appears on Zodiac lock.";
            else if (r.k === "unknown") t = "I don\u2019t see this animal anywhere.";
            else if (seen[r.id]) t = "You\u2019ve already named that one.";
            else { seen[r.id] = 1; lockRow(i, r.id); return; }
            msgs[i].textContent = t; ok = false;
            tms[i] = setTimeout(function () { msgs[i].style.opacity = "0"; tms[i] = setTimeout(function () { msgs[i].textContent = ""; }, 1600); }, 30000);
          });
          ins.forEach(function (x) { if (x.readOnly) lk.push({ v: x.value, id: x.getAttribute("data-id") }); });
          jset(ZL_KL, lk);
          if (!ok) return;
          try { TB().setFlag("zodiacHelp", true); } catch (e) {}
          var o = { id: c.id + ".1", area: c.area, label: "", text: ZL_DONE.replace(/\[\[|\]\]/g, "") };
          var tk = taken(); if (tk.indexOf(o.id) < 0) { tk.push(o.id); jset(KT, tk); }
          commit(word, o);
          open(function (b2) {
            title(b2); var cl = el("div", "ctClue");
            ZL_DONE.split(/(\[\[[^\]]+\]\])/).forEach(function (x) { if (!x) return; if (x.slice(0, 2) === "[[") cl.appendChild(el("span", "ctPulse", x.slice(2, -2))); else cl.appendChild(document.createTextNode(x)); });
            b2.appendChild(cl); b2.appendChild(el("div", "ctBtns")).appendChild(btn("Thank you", "pri", function () { close(); if (done) done(); }));
          });
        };
        bt.appendChild(btn("Submit", "pri", go));
        bt.appendChild(btn("Not now", 0, back));
        var HK = "ctZlHintT", t0 = 0, hb = null;
        try { t0 = parseInt(localStorage.getItem(HK), 10) || 0; if (!t0) { t0 = Date.now(); localStorage.setItem(HK, String(t0)); } } catch (e) { t0 = Date.now(); }
        function showHintBtn() {
          if (hb || !bt.parentNode) return;
          hb = btn("Give me a hint?", "pri", function () { hint.style.display = ""; hb.style.display = "none"; });
          bt.appendChild(hb);
        }
        var left = 180000 - (Date.now() - t0);
        if (left <= 0) showHintBtn(); else setTimeout(showHintBtn, left);
        (ins.filter(function (x) { return !x.readOnly; })[0] || ins[0]).focus();
        ins.forEach(function (x) { x.addEventListener("keydown", function (e) { if (e.key === "Enter") go(); }); });
      });
    }
  }
  function showItems(c, word, done, back) {
    open(function (b) {
      b.appendChild(el("h3", 0, c.area)); b.appendChild(el("p", "ctSub", "Which one?"));
      c.items.filter(function (i) { return all(i.when); }).forEach(function (i) {
        entry(b, i.area, null, function () { var o = offerOf(i); if (!o || !o.text) return nothing(word, function () { showItems(c, word, done, back); }); choose(word, o, done); });
      });
      var bt = el("div", "ctBtns"); b.appendChild(bt); bt.appendChild(btn("Back", 0, back));
    });
  }
  function showLog() {
    var l = log();
    open(function (b) {
      b.appendChild(el("h3", 0, "Your clues"));
      if (credits() > 0) { b.appendChild(el("p", "ctSub", credits() + " banked clue" + (credits() === 1 ? "" : "s") + " waiting to be spent.")); b.appendChild(el("div", "ctBtns")).appendChild(btn("Spend a banked clue", "pri", spend)); }
      else b.appendChild(el("p", "ctSub", "You don't have any clues banked yet."));
      l.slice().reverse().forEach(function (e) { var d = el("div", "ctLog"); d.appendChild(el("small", 0, e.a + " · " + e.l)); d.appendChild(rich(el("div", 0), e.t)); b.appendChild(d); });
      b.appendChild(el("div", "ctBtns")).appendChild(btn("Close", "pri", close));
    });
  }


  /* the tally: a small tab on every page showing how many banked clues are waiting */
  var tab;
  function drawTab() {
    if (window.TB_NOCLUETAB || !document.body) return;
    if (!tab) { tab = document.createElement("button"); tab.id = "ctTab"; tab.type = "button"; tab.onclick = function () { credits() > 0 ? spend() : showLog(); }; document.body.appendChild(tab); }
    var n = credits(); tab.innerHTML = ""; tab.appendChild(document.createTextNode("Banked clues"));
    var c = el("span", "ctCount", String(n)); tab.appendChild(c); tab.className = n > 0 ? "has" : "";
    tab.setAttribute("aria-label", n + " banked clues");
  }
  var tcss = document.createElement("style");
  tcss.textContent = "#ctTab{position:fixed;left:14px;bottom:60px;z-index:9000;display:flex;align-items:center;gap:8px;background:linear-gradient(#2a1d14,#1b1410);color:#e9dcc3;border:1px solid #c9a45c;border-radius:3px;font:700 12px/1 Cinzel,Georgia,serif;letter-spacing:.14em;text-transform:uppercase;padding:9px 12px;cursor:pointer}#ctTab:hover{background:linear-gradient(#3a2a1c,#2a1d14)}#ctTab .ctCount{min-width:20px;height:20px;border-radius:10px;background:#3a2a1c;color:#c9a45c;display:inline-flex;align-items:center;justify-content:center;font:700 12px Georgia,serif;letter-spacing:0}#ctTab.has .ctCount{background:#c9a45c;color:#1b1410}";
  document.head.appendChild(tcss);
  if (document.body) drawTab(); else document.addEventListener("DOMContentLoaded", drawTab);
  window.addEventListener("storage", function (e) { if (e.key === KB) drawTab(); });
  window.ClueTree = { strikes: strikes, cheat: cheat, cheats: CHEATS, tree: TREE, cats: CATS, dealer: DEALER, menu: menuEntries, dealerOffer: dealerOffer, seen: seenList, config: CFG, options: options, offerOf: offerOf, taken: taken, words: words, log: log, test: test, exchange: exchange, showLog: showLog, spend: spend, credits: credits, cooldownLeft: cooldownLeft, loadWords: loadWords,
    reset: function () { try { localStorage.removeItem(KT); localStorage.removeItem(KW); localStorage.removeItem(KL); localStorage.removeItem(KB); localStorage.removeItem(KC); changed(); } catch (e) {} } };
})();
