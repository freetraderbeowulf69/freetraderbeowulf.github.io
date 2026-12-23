/* RANK: seven ranks, earned from points. Every number here is a first guess and is meant to be tuned.
   TO EDIT: change RANKS (titles, lowest to highest) and THRESHOLDS (points needed for ranks 2 to 7), or the POINTS table. */
(function () {
  var RANKS = ["Cornell", "Z-listed", "Visitas", "House Guest", "Keeper of the House", "A-", "Master Thief", "Top of the Class"];
  var SUBS = [
    "Wow. We forget there even was a rank this low...",
    "So close! Come back again next year?",
    "Nice start! Come back again in the fall?",
    "Good enough! Come back anytime!",
    "Solid!",
    "Nice work! Only 25% (+ four) players achieve this rank!",
    "Congrats! You're ready to work for McKinsey!",
    "Congratulations! You are currently the #1 ranked player and hold the top spot in this game. Enjoy the crippling anxiety over losing it!"
  ];
  var THRESHOLDS = [8, 16, 24, 32, 40, 48];          /* points needed to reach rank 1 to 6; rank 7 (Top of the Class) is only for the current #1 player: pass top:true to compute() */
  var POINTS = {
    tile: 0.5,              /* per tile found */
    bonus: 4,               /* Moby Dick chest solved */
    animalRoom: 0.3, animalBoth: 0.3, animalPhoenix: 0.22, animalLuci: 0.22, animalRef: 0.12,   /* final bonus puzzle: each creature listed (room-only > phoenix/Luci > reference-sheet-only; at most about 4.5 points in all) */
    treasure: 8,            /* escaped with the treasure */
    life: 2,                /* escaped without it */
    mice: 0,                /* killed by laser mice */
    clue: -0.5,             /* each ordinary clue used */
    clueForWord: -2,        /* each clue bought by trading in a word (the word's rarity points still count) */
    wrong: -0.1,            /* each wrong answer entered */
    lockout: -5,            /* each ten-minute cooldown triggered by suspected word farming (a third very distinct word within 30s of the warning). No penalty for trying during a cooldown. */
    farming: -1,            /* each word offered that is too obscure to trade (word farming; counted once per word) */
    quistoryOpen: 0.5, quistoryOpenCap: 3   /* each time the player opens the fact bank themselves, up to the cap */
  };
  /* rarity of a word made: 0 common, 1 uncommon, 2 rare, 3 very rare (or not in the word list) */
  function compute(i) {
    var P = POINTS, b = [], total = 0;
    function add(label, v) { v = Math.round(v * 100) / 100; if (v) b.push([label, v]); total += v; }
    add("Tiles found", (i.tiles || 0) * P.tile);
    add("Bonus puzzle", i.bonus ? P.bonus : 0);
    var an = i.animals || {};
    add("Animal census", (an.room || 0) * P.animalRoom + (an.both || 0) * P.animalBoth + (an.phoenix || 0) * P.animalPhoenix + (an.luci || 0) * P.animalLuci + (an.ref || 0) * P.animalRef);
    add("Ending", i.ending == "treasure" ? P.treasure : i.ending == "life" ? P.life : P.mice);
    var r = 0; (i.wordRarity || []).forEach(function (x) { r += x; }); add("Word rarity", r);
    add("Clues from trading words", (i.cluesForWords || 0) * P.clueForWord);
    add("Other clues", Math.max(0, (i.clues || 0) - (i.cluesForWords || 0)) * P.clue);
    add("Wrong answers", (i.wrong || 0) * P.wrong);
    add("Trading penalties", (i.lockouts || 0) * P.lockout);
    add("Trading penalties", (i.farming || 0) * P.farming);
    add("Opening the Quistory bank", Math.min(P.quistoryOpenCap, (i.quistoryOpens || 0) * P.quistoryOpen));
    var idx = 0; THRESHOLDS.forEach(function (t, k) { if (total >= t) idx = k + 1; });
    if (i.top) idx = 7;
    return { points: Math.round(total * 100) / 100, index: idx, rank: RANKS[idx], sub: SUBS[idx], breakdown: b };
  }
  window.Rank = { ranks: RANKS, subs: SUBS, thresholds: THRESHOLDS, points: POINTS, compute: compute };
})();
