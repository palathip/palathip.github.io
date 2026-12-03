/* Resume as a side-scrolling platformer. Loaded on demand by desktop.js.
   Every sprite is drawn with rectangles, so there are no image assets.
   Each resume section is a stage; walking into a terminal opens that part of the resume. */
(function () {
  "use strict";

  var W = 256;
  var H = 144;
  var GROUND = 120;

  var GRAVITY = 0.26;
  var JUMP_V = -5.3;
  var MAX_FALL = 6;
  var RUN = 1.5;
  var STEP = 1000 / 60;

  /* sky top, sky bottom, far skyline, near skyline, floor, accent */
  var PALETTES = [
    ["#16255a", "#3a63c4", "#122046", "#1a2d63", "#23356f", "#7fd6ff"],
    ["#3a1850", "#9a3f93", "#2c1240", "#42205c", "#4b2766", "#ffb3f0"],
    ["#0e3b3c", "#2f9a86", "#0b2d30", "#124a47", "#17504d", "#9bffdc"],
    ["#4a2a12", "#c4762f", "#38200d", "#5c3515", "#6a3d18", "#ffd98a"],
    ["#3a1a24", "#b8404f", "#2b1219", "#4d2230", "#5a2736", "#ffb0a0"],
    ["#1d2a4d", "#5b7bd8", "#162040", "#28386a", "#2e407a", "#c6d6ff"],
    ["#1f3a1a", "#5aa13d", "#162b13", "#2c5223", "#335e29", "#d3ff9f"],
    ["#2a1f4d", "#7a5fd0", "#1e1640", "#382a6a", "#40307a", "#e0d0ff"]
  ];

  function hex(c) {
    return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  }

  function rgb(a) {
    return "rgb(" + Math.round(a[0]) + "," + Math.round(a[1]) + "," + Math.round(a[2]) + ")";
  }

  function seeded(seed) {
    var s = seed >>> 0 || 1;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function hash(n) {
    var x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }


  /* ---------- sprites: pixel grids, drawn facing right and mirrored for left ---------- */
  /* sprite:start */
  var PAL = {
    K: "#0b0b12", H: "#1b1b24", h: "#454556", S: "#ffd2a6", s: "#e7a77c", M: "#d9655a",
    B: "#262a35", b: "#454c60", W: "#ffffff", w: "#d5deea", R: "#e32b2b", r: "#a8161c",
    P: "#14141c", p: "#4a4a58", C: "#8b5a2b", c: "#b98049", L: "#d9b34a",
    G: "#4cbf3f", g: "#8fe86f", d: "#2b7a24", E: "#0b0b12", Y: "#fff3a0", X: "#ff4d4d",
    Z: "#f3f6fa", z: "#a9b4c4", y: "#6e7c90", J: "#141820"
  };
  var HURT = { K: "#0b0b12" };

  var HERO_W = 24;
  var HERO_H = 24;

  var HERO_HEAD = [
    "........KKKKKKK.........",
    "......KKHHHHHHHKK.......",
    ".....KHHHhhhHHHHHK......",
    "....KHHHhHHHHHHHHHK.....",
    "....KHHHHHHHHHHHHHK.....",
    "....KHHHHHHHSSHSSSSK....",
    "....KHHHHSSSSSSSSSSK....",
    "....KHHsSSSSSKSSSKSK....",
    "....KHHsSSSSSKSSSKSK....",
    "....KKHSSSSSSSSSSSSK....",
    ".....KKsSSSSSSMMSSK.....",
    "......KKSSSSSSSSKK......"
  ];
  /* Same outline as the suited sprite. Jacket pixels are now a white shirt with a red tie. */
  var HERO_TORSO = [
    ".......KKWWwRwWWKK......",
    "......KWWWWwRWWWWWK.....",
    ".....KwWWWWwRRWWWWWK....",
    ".....KwWWWWwrRWWWWWK....",
    ".....KwWWWWWWWWWWWWK....",
    "......KKWWWWWWWWWWKK...."
  ];
  var LEGS = {
    idle: [
      ".......KBBBKKBBBK.......",
      ".......KBBBKKBBBK.......",
      ".......KBBBKKBBBK.......",
      ".......KBBK..KBBK.......",
      "......KPppK..KPpppK.....",
      "......KKKKK..KKKKKK....."
    ],
    runA: [
      "......KBBBK.KBBBK.......",
      ".....KBBBK...KBBBK......",
      "....KBBBK.....KBBK......",
      "...KBBBK......KBBK......",
      "..KPppPK......KPpppK....",
      "..KKKKK.......KKKKKK...."
    ],
    runB: [
      "........KBBBBBBK........",
      ".......KBBBK.KBBK.......",
      ".......KBBK...KBBK......",
      "......KPppK....KPpK.....",
      "......KKKKK.....KKK.....",
      "........................"
    ],
    runC: [
      ".......KBBBKBBBK........",
      "......KBBBK..KBBK.......",
      ".....KBBBK....KBBK......",
      "....KPppK......KBBK.....",
      "....KKKKK......KPpppK...",
      "...............KKKKKK..."
    ],
    jump: [
      ".......KBBBKKBBBBK......",
      "......KBBBK..KBBBBK.....",
      ".....KBBBK....KBBK......",
      ".....KPppK....KPppK.....",
      ".....KKKKK....KKKKK.....",
      "........................"
    ]
  };
  /* front arm overlays: [x, y, grid] */
  var ARM = {
    idle: [17, 13, ["KWWK", "KwWK", "KWWK", "KwwK", "KSSK", ".KK."]],
    shoot: [17, 13, ["KKKKKKK..", "KwWWWWWSK", "KWWWWWWSK", "KKKKKKKK."]],
    jump: [17, 6, [".KK.", "KSSK", "KwwK", "KWWK", "KwWK", "KWWK", "KWWK"]]
  };
  /* Back arm. A closed MacBook is tucked against the side; the narrow silver strip is its thin edge. */
  var CASE = [
    "......KWWK",
    "......KwWK",
    "......KWWK",
    "......KwwK",
    ".....KKSSK",
    "....KZzZK.",
    "....KZyJK.",
    "....KZyJK.",
    "....KZyJK.",
    "....KZzZK.",
    ".....KKK.."
  ];
  var BUG = [
    [
      "..K......K..",
      "...K....K...",
      "..KKKKKKKK..",
      ".KGggGGGWWK.",
      "KGgGGGGGWEK.",
      "KGGGGGGGddGK",
      "KGGdGGdGGGXK",
      ".KKKKKKKKKK.",
      ".K..K..K..K."
    ],
    [
      "..K......K..",
      "...K....K...",
      "..KKKKKKKK..",
      ".KGggGGGWWK.",
      "KGgGGGGGWEK.",
      "KGGGGGGGddGK",
      "KGGdGGdGGGXK",
      ".KKKKKKKKKK.",
      "..K..K..K.K."
    ]
  ];
  var WINGS = [["KK...KK", "KwK.KwK", ".K...K."], ["...K...", "KwwKwwK", "KKK.KKK"]];
  var CARD = ["KKKKKK", "KWWWWK", "KWRwwK", "KKKKKK"];

  function drawGrid(ctx, grid, x, y, flip, width, pal) {
    for (var r = 0; r < grid.length; r++) {
      var row = grid[r];
      for (var c = 0; c < row.length; c++) {
        var ch = row.charAt(c);
        if (ch === ".") continue;
        ctx.fillStyle = (pal && pal[ch]) || (pal && pal["*"]) || PAL[ch] || "#f0f";
        ctx.fillRect(flip ? x + width - 1 - c : x + c, y + r, 1, 1);
      }
    }
  }

  /* pose: idle | runA | runB | runC | jump; shooting swaps the front arm */
  function drawHeroSprite(ctx, x, y, flip, pose, shooting, hurt, swing) {
    var pal = hurt ? { K: PAL.K, "*": "#ffffff" } : null;
    var lift = pose === "runB" ? -1 : 0;
    function part(grid, ox, oy) {
      var len = grid[0].length;
      drawGrid(ctx, grid, flip ? x + HERO_W - ox - len : x + ox, y + oy + lift, flip, len, pal);
    }
    part(LEGS[pose] || LEGS.idle, 0, 18);
    part(CASE, -1 + (swing || 0), pose === "jump" ? 9 : 11);
    part(HERO_TORSO, 0, 12);
    part(HERO_HEAD, 0, 0);
    var arm = shooting ? ARM.shoot : (pose === "jump" ? ARM.jump : ARM.idle);
    part(arm[2], arm[0], arm[1]);
  }
  /* sprite:end */

  /* ---------- level ---------- */
  function buildLevel(sections) {
    var rand = seeded(20260);
    var zones = [];
    var stations = [];
    var platforms = [];
    var bugs = [];
    var x = 150;

    sections.forEach(function (sec, zi) {
      var items = sec.items && sec.items.length ? sec.items : [{ title: sec.title, html: sec.html }];
      var zone = { id: sec.id, title: sec.title, index: zi, x0: x, x1: 0, pal: PALETTES[zi % PALETTES.length].map(hex) };
      zones.push(zone);
      var zoneStations = [];
      items.forEach(function (item, ii) {
        x += 190;
        var st = { x: x, title: item.title, html: item.html, zone: zi, section: sec.title, visited: false, id: sec.id + "-" + ii };
        stations.push(st);
        zoneStations.push(st);
      });
      x += 150;
      zone.x1 = x;

      /* platforms and bugs between this zone's start and its stations */
      var from = zone.x0 + 50;
      while (from < zone.x1 - 60) {
        var nearStation = zoneStations.some(function (st) { return Math.abs(st.x - from) < 50; });
        if (!nearStation && rand() < 0.75) {
          var tall = rand() < 0.5;
          var w = 40 + Math.floor(rand() * 3) * 8;
          platforms.push({ x: Math.round(from), y: GROUND - (tall ? 40 : 24), w: w });
          if (tall && rand() < 0.6) platforms.push({ x: Math.round(from - 50), y: GROUND - 22, w: 36 });
        }
        from += 110 + Math.floor(rand() * 40);
      }
      var bx = zone.x0 + 110;
      while (bx < zone.x1 - 80) {
        var close = zoneStations.some(function (st) { return Math.abs(st.x - bx) < 56; });
        if (!close) {
          var fly = rand() < 0.35;
          bugs.push({
            x: bx, y: fly ? GROUND - 54 - rand() * 14 : GROUND - 9, baseY: fly ? GROUND - 54 - rand() * 14 : 0,
            w: 12, h: 9, fly: fly, dir: rand() < 0.5 ? -1 : 1, range: 34 + rand() * 24, home: bx,
            alive: true, t: rand() * 6, dead: 0
          });
        }
        bx += 120 + rand() * 60;
      }
    });

    return { width: x + 120, zones: zones, stations: stations, platforms: platforms, bugs: bugs };
  }

  /* ---------- mount ---------- */
  function mount(host, opts) {
    var level = buildLevel(opts.sections);
    var reduced = opts.reducedMotion || function () { return false; };
    var isActive = opts.isActive || function () { return true; };

    host.innerHTML =
      '<div class="rg" tabindex="0" role="application" aria-label="Resume game. Move with the arrow keys, jump with Space, shoot with X, read terminals with E.">' +
        '<div class="rg-hud" aria-hidden="true">' +
          '<span class="rg-stage"></span>' +
          '<span class="rg-stat"><b class="rg-read">0</b>/' + level.stations.length + ' read</span>' +
          '<span class="rg-stat"><b class="rg-bugs">0</b>/' + level.bugs.length + ' bugs fixed</span>' +
        "</div>" +
        '<div class="rg-stagewrap"><canvas class="rg-canvas" width="768" height="432"></canvas></div>' +
        '<div class="rg-panel" role="dialog" aria-modal="true" aria-labelledby="rg-panel-title" hidden>' +
          '<div class="rg-panel-card">' +
            '<div class="rg-panel-head"><p class="rg-panel-kicker"></p><h3 id="rg-panel-title" class="rg-panel-title"></h3></div>' +
            '<div class="rg-panel-body"></div>' +
            '<div class="rg-panel-foot"><button type="button" class="rg-continue">Continue ▶</button></div>' +
          "</div>" +
        "</div>" +
        '<div class="rg-toast" role="status" aria-live="polite"></div>' +
        '<p class="rg-keys" aria-hidden="true"><kbd>←</kbd><kbd>→</kbd> move <kbd>Space</kbd> jump <kbd>X</kbd> shoot <kbd>E</kbd> read terminal <kbd>Esc</kbd> close</p>' +
        '<div class="rg-pad" aria-label="Touch controls">' +
          '<div class="rg-pad-l"><button type="button" class="rg-btn" data-key="left" aria-label="Move left">◀</button><button type="button" class="rg-btn" data-key="right" aria-label="Move right">▶</button></div>' +
          '<button type="button" class="rg-btn rg-read-btn" data-key="read" hidden>READ</button>' +
          '<div class="rg-pad-r"><button type="button" class="rg-btn rg-btn-b" data-key="shoot" aria-label="Shoot">B</button><button type="button" class="rg-btn rg-btn-a" data-key="jump" aria-label="Jump">A</button></div>' +
        "</div>" +
      "</div>";

    var root = host.querySelector(".rg");
    var canvas = host.querySelector(".rg-canvas");
    var ctx = canvas.getContext("2d");
    var stageWrap = host.querySelector(".rg-stagewrap");
    var stageEl = host.querySelector(".rg-stage");
    var readEl = host.querySelector(".rg-read");
    var bugsEl = host.querySelector(".rg-bugs");
    var panel = host.querySelector(".rg-panel");
    var panelTitle = host.querySelector(".rg-panel-title");
    var panelKicker = host.querySelector(".rg-panel-kicker");
    var panelBody = host.querySelector(".rg-panel-body");
    var continueBtn = host.querySelector(".rg-continue");
    var toastEl = host.querySelector(".rg-toast");
    var readBtn = host.querySelector(".rg-read-btn");

    /* ---------- state ---------- */
    var hero, shots, particles, camX, zoneIdx, bannerT, bugCount, readCount, checkpoint, toastT, frame;
    var keys = { left: false, right: false, jump: false, shoot: false };
    var jumpHeld = false;
    var shootHeld = false;
    var interactQueued = false;
    var panelOpen = false;
    var near = null;
    var raf = 0;
    var last = 0;
    var acc = 0;
    var scale = 3;
    var tint = level.zones[0].pal.map(function (c) { return c.slice(); });

    function reset() {
      hero = { x: 70, y: GROUND - 22, vx: 0, vy: 0, w: 12, h: 22, face: 1, ground: true, coyote: 0, hp: 28, inv: 0, shoot: 0, run: 0, hurt: 0 };
      shots = [];
      particles = [];
      camX = 0;
      zoneIdx = -1;
      bannerT = 0;
      bugCount = 0;
      readCount = 0;
      checkpoint = 70;
      toastT = 0;
      frame = 0;
      level.stations.forEach(function (st) { st.visited = false; });
      level.bugs.forEach(function (b) { b.alive = true; b.dead = 0; b.x = b.home; });
      syncHud();
    }

    function syncHud() {
      readEl.textContent = String(readCount);
      bugsEl.textContent = String(bugCount);
      var z = level.zones[Math.max(0, zoneIdx)];
      stageEl.textContent = "Stage " + (z.index + 1) + " · " + z.title;
    }

    function toast(message) {
      toastEl.textContent = message;
      toastEl.classList.add("is-on");
      toastT = 150;
    }

    /* ---------- panel ---------- */
    function openPanel(st) {
      panelOpen = true;
      interactQueued = false;
      keys.jump = keys.shoot = false;
      panelKicker.textContent = "Stage " + (st.zone + 1) + " · " + st.section;
      panelTitle.textContent = st.title;
      panelBody.innerHTML = st.html;
      panelBody.scrollTop = 0;
      panel.hidden = false;
      root.classList.add("has-panel");
      if (!st.visited) {
        st.visited = true;
        readCount++;
        checkpoint = st.x - 36;
        syncHud();
        if (readCount === level.stations.length) setTimeout(function () { toast("All stages cleared. Thanks for playing!"); }, 400);
      }
      continueBtn.focus({ preventScroll: true });
    }

    function closePanel() {
      if (!panelOpen) return;
      panelOpen = false;
      panel.hidden = true;
      root.classList.remove("has-panel");
      root.focus({ preventScroll: true });
    }

    continueBtn.addEventListener("click", closePanel);

    /* ---------- input ---------- */
    function clearKeys() {
      keys.left = keys.right = keys.jump = keys.shoot = false;
      interactQueued = false;
    }

    var KEYMAP = {
      ArrowLeft: "left", a: "left", A: "left",
      ArrowRight: "right", d: "right", D: "right",
      " ": "jump", z: "jump", Z: "jump", w: "jump", W: "jump",
      x: "shoot", X: "shoot", j: "shoot", J: "shoot", k: "shoot", K: "shoot"
    };

    function typing(target) {
      return target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
    }

    document.addEventListener("keydown", function (event) {
      if (!isActive() || typing(event.target) || event.metaKey || event.ctrlKey || event.altKey) return;
      if (panelOpen) {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          closePanel();
        }
        return;
      }
      var name = KEYMAP[event.key];
      var read = event.key === "e" || event.key === "E" || event.key === "Enter" || event.key === "ArrowUp";
      if (!name && !read) return;
      /* Let a focused button/link keep Enter and Space. */
      if (event.target.closest && event.target.closest("button, a") && !root.contains(event.target)) return;
      event.preventDefault();
      if (name) keys[name] = true;
      if (read && !event.repeat) interactQueued = true;
    }, true);

    document.addEventListener("keyup", function (event) {
      if (!isActive()) return;
      var name = KEYMAP[event.key];
      if (name) {
        keys[name] = false;
        if (event.key === " ") event.preventDefault();
      }
    }, true);

    window.addEventListener("blur", clearKeys);

    Array.prototype.forEach.call(host.querySelectorAll("[data-key]"), function (btn) {
      var name = btn.dataset.key;
      function down(event) {
        event.preventDefault();
        if (btn.setPointerCapture) { try { btn.setPointerCapture(event.pointerId); } catch (e) { /* ignore */ } }
        btn.classList.add("is-down");
        if (name === "read") interactQueued = true; else keys[name] = true;
      }
      function up() {
        btn.classList.remove("is-down");
        if (name !== "read") keys[name] = false;
      }
      btn.addEventListener("pointerdown", down);
      btn.addEventListener("pointerup", up);
      btn.addEventListener("pointercancel", up);
      btn.addEventListener("lostpointercapture", up);
      btn.addEventListener("contextmenu", function (event) { event.preventDefault(); });
    });

    /* ---------- simulation ---------- */
    function burst(x, y, color, n) {
      for (var i = 0; i < n; i++) {
        var a = Math.random() * Math.PI * 2;
        particles.push({ x: x, y: y, vx: Math.cos(a) * (0.6 + Math.random()), vy: Math.sin(a) * (0.6 + Math.random()) - 0.8, life: 24 + Math.random() * 14, color: color });
      }
    }

    function respawn() {
      hero.x = Math.max(40, checkpoint);
      hero.y = GROUND - hero.h;
      hero.vx = hero.vy = 0;
      hero.hp = 28;
      hero.inv = 90;
      toast("Respawned at the last checkpoint");
    }

    function update() {
      frame++;

      /* movement */
      var dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      hero.vx = dir * RUN;
      if (dir) hero.face = dir;
      hero.run = dir && hero.ground ? hero.run + 1 : 0;

      if (hero.ground) hero.coyote = 6; else if (hero.coyote > 0) hero.coyote--;
      if (keys.jump && !jumpHeld && hero.coyote > 0) {
        hero.vy = JUMP_V;
        hero.ground = false;
        hero.coyote = 0;
      }
      if (!keys.jump && hero.vy < -2) hero.vy *= 0.6;
      jumpHeld = keys.jump;

      hero.vy = Math.min(MAX_FALL, hero.vy + GRAVITY);
      var prevBottom = hero.y + hero.h;
      hero.x = Math.max(8, Math.min(level.width - 20, hero.x + hero.vx));
      hero.y += hero.vy;

      var landed = false;
      var bottom = hero.y + hero.h;
      if (hero.vy >= 0) {
        if (bottom >= GROUND) { hero.y = GROUND - hero.h; landed = true; }
        else {
          for (var i = 0; i < level.platforms.length; i++) {
            var p = level.platforms[i];
            if (hero.x + hero.w > p.x && hero.x < p.x + p.w && prevBottom <= p.y + 1 && bottom >= p.y) {
              hero.y = p.y - hero.h;
              landed = true;
              break;
            }
          }
        }
      }
      if (landed) { hero.vy = 0; hero.ground = true; } else hero.ground = false;
      if (hero.y < -30) hero.y = -30;

      /* shooting */
      if (keys.shoot && !shootHeld && shots.length < 3) {
        shots.push({ x: hero.face > 0 ? hero.x + 18 : hero.x - 12, y: hero.y + 12, vx: hero.face * 4.2, life: 70, w: 6, h: 4 });
        hero.shoot = 14;
      }
      shootHeld = keys.shoot;
      if (hero.shoot > 0) hero.shoot--;

      shots.forEach(function (s) {
        s.x += s.vx;
        s.life--;
        level.bugs.forEach(function (b) {
          if (!b.alive || s.life <= 0) return;
          if (s.x < b.x + b.w && s.x + s.w > b.x && s.y < b.y + b.h && s.y + s.h > b.y) {
            b.alive = false;
            b.dead = 20;
            s.life = 0;
            bugCount++;
            burst(b.x + b.w / 2, b.y + b.h / 2, "#9dff7a", 9);
            syncHud();
          }
        });
      });
      shots = shots.filter(function (s) { return s.life > 0; });

      /* bugs */
      level.bugs.forEach(function (b) {
        if (!b.alive) { if (b.dead > 0) b.dead--; return; }
        b.t += 0.06;
        b.x += b.dir * (b.fly ? 0.5 : 0.35);
        if (Math.abs(b.x - b.home) > b.range) b.dir *= -1;
        if (b.fly) b.y = b.baseY + Math.sin(b.t * 2) * 8;
        if (hero.inv <= 0 && hero.x < b.x + b.w - 1 && hero.x + hero.w > b.x + 1 && hero.y < b.y + b.h && hero.y + hero.h > b.y) {
          hero.hp -= 6;
          hero.inv = 80;
          hero.hurt = 14;
          hero.vy = -2.4;
          hero.x -= (b.x > hero.x ? 1 : -1) * 12;
          burst(hero.x + 6, hero.y + 9, "#ffe27a", 6);
          if (hero.hp <= 0) respawn();
        }
      });
      if (hero.inv > 0) hero.inv--;
      if (hero.hurt > 0) hero.hurt--;
      if (hero.hp < 28 && frame % 90 === 0) hero.hp++;

      /* terminals */
      near = null;
      level.stations.forEach(function (st) {
        if (Math.abs(st.x + 8 - (hero.x + hero.w / 2)) < 16) near = st;
      });
      if (near && !near.visited && !panelOpen) { openPanel(near); near = null; }
      else if (near && interactQueued && !panelOpen) { openPanel(near); }
      interactQueued = false;
      readBtn.hidden = !near;

      /* particles */
      particles.forEach(function (p) { p.x += p.vx; p.y += p.vy; p.vy += 0.08; p.life--; });
      particles = particles.filter(function (p) { return p.life > 0; });

      /* camera, stage change, palette blend */
      var target = hero.x + hero.w / 2 - W * 0.42 + hero.face * 22;
      target = Math.max(0, Math.min(level.width - W, target));
      camX += (target - camX) * (reduced() ? 1 : 0.12);

      var cx = hero.x + hero.w / 2;
      var zi = 0;
      for (var z = 0; z < level.zones.length; z++) if (cx >= level.zones[z].x0 - 40) zi = z;
      if (zi !== zoneIdx) {
        zoneIdx = zi;
        bannerT = 150;
        syncHud();
      }
      var pal = level.zones[zi].pal;
      for (var k = 0; k < 6; k++) for (var c = 0; c < 3; c++) tint[k][c] += (pal[k][c] - tint[k][c]) * 0.05;
      if (bannerT > 0) bannerT--;
      if (toastT > 0) { toastT--; if (toastT === 0) toastEl.classList.remove("is-on"); }
    }

    /* ---------- drawing ---------- */
    function rect(x, y, w, h, color) {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), w, h);
    }

    function drawSkyline(speed, color, base, seed, minH, maxH) {
      var cell = 26;
      var off = Math.round(camX * speed);
      var first = Math.floor(off / cell);
      ctx.fillStyle = color;
      for (var i = first; i <= first + Math.ceil(W / cell) + 1; i++) {
        var h = minH + Math.floor(hash(i + seed) * (maxH - minH));
        var x = i * cell - off;
        ctx.fillRect(x, base - h, cell - 4, h);
      }
    }

    function drawWindows(speed, color, base, seed, minH, maxH) {
      var cell = 26;
      var off = Math.round(camX * speed);
      var first = Math.floor(off / cell);
      ctx.fillStyle = color;
      for (var i = first; i <= first + Math.ceil(W / cell) + 1; i++) {
        var h = minH + Math.floor(hash(i + seed) * (maxH - minH));
        var x = i * cell - off;
        for (var wy = base - h + 6; wy < base - 6; wy += 9) {
          for (var wx = 4; wx < cell - 8; wx += 8) {
            if (hash(i * 31 + wy * 7 + wx) > 0.55) ctx.fillRect(x + wx, wy, 3, 3);
          }
        }
      }
    }

    function drawHero() {
      if (hero.inv > 0 && Math.floor(hero.inv / 3) % 2 === 0) return;
      var pose = "idle";
      var swing = 0;
      if (!hero.ground) pose = "jump";
      else if (hero.run) {
        var cyc = Math.floor(hero.run / 7) % 4;
        pose = ["runA", "runB", "runC", "runB"][cyc];
        swing = cyc === 0 ? -1 : (cyc === 2 ? 1 : 0);
      }
      var x = Math.round(hero.x - 6 - camX);
      var y = Math.round(hero.y + hero.h - HERO_H);
      drawHeroSprite(ctx, x, y, hero.face < 0, pose, hero.shoot > 0, hero.hurt > 0, swing);
    }

    function drawBug(b) {
      if (!b.alive) return;
      var x = Math.round(b.x - camX);
      var y = Math.round(b.y) - 1;
      var f = Math.floor(b.t * 6) % 2;
      if (b.fly) drawGrid(ctx, WINGS[Math.floor(b.t * 10) % 2], x + 2, y - 2, b.dir < 0, 7);
      drawGrid(ctx, BUG[f], x, y, b.dir < 0, 12);
    }

    function drawStation(st, accent) {
      var x = Math.round(st.x - camX);
      var y = GROUND - 22;
      ctx.fillStyle = "#0e1630";
      ctx.fillRect(x - 1, y + 2, 18, 20);
      ctx.fillStyle = "#2a3a6a";
      ctx.fillRect(x, y + 3, 16, 18);
      ctx.fillStyle = "#1a2548";
      ctx.fillRect(x, y + 17, 16, 4);
      ctx.fillStyle = st.visited ? "#17381f" : "#06121f";
      ctx.fillRect(x + 2, y + 5, 12, 9);
      var glow = st.visited ? "#5be37a" : accent;
      ctx.fillStyle = glow;
      if (st.visited) {
        ctx.fillRect(x + 4, y + 9, 2, 2); ctx.fillRect(x + 6, y + 11, 2, 2); ctx.fillRect(x + 8, y + 9, 2, 2); ctx.fillRect(x + 10, y + 7, 2, 2);
      } else {
        var blink = Math.floor(frame / 20) % 2;
        ctx.fillRect(x + 4, y + 7, 8, 1);
        ctx.fillRect(x + 4, y + 9, 6, 1);
        ctx.fillRect(x + 4, y + 11, blink ? 4 : 7, 1);
      }
      ctx.fillStyle = "#ffcf5a";
      ctx.fillRect(x + 3, y + 18, 2, 2);
      ctx.fillStyle = "#ff6f6f";
      ctx.fillRect(x + 7, y + 18, 2, 2);
      /* bobbing marker */
      var bob = Math.round(Math.sin(frame / 10) * 2);
      var marker = st === near ? "#ffffff" : (st.visited ? "#5be37a" : "#ffd24a");
      ctx.fillStyle = marker;
      ctx.fillRect(x + 6, y - 10 + bob, 4, 4);
      ctx.fillRect(x + 7, y - 5 + bob, 2, 2);
    }

    function drawGate(zone, accent) {
      var x = Math.round(zone.x0 - camX);
      if (x < -40 || x > W + 40) return;
      ctx.fillStyle = "#0e1630";
      ctx.fillRect(x - 2, GROUND - 70, 6, 70);
      ctx.fillRect(x + 40, GROUND - 70, 6, 70);
      ctx.fillRect(x - 2, GROUND - 72, 48, 6);
      ctx.fillStyle = accent;
      ctx.fillRect(x - 2, GROUND - 66, 48, 1);
      ctx.fillRect(x, GROUND - 70, 2, 70);
      ctx.fillRect(x + 42, GROUND - 70, 2, 70);
      ctx.fillStyle = "#06121f";
      ctx.fillRect(x + 6, GROUND - 62, 32, 14);
      ctx.fillStyle = accent;
      ctx.font = "bold 7px 'Courier New', monospace";
      ctx.textAlign = "center";
      ctx.fillText("STAGE " + (zone.index + 1), x + 22, GROUND - 56);
      ctx.fillText(zone.title.toUpperCase().slice(0, 12), x + 22, GROUND - 49);
    }

    function draw() {
      var pal = tint;
      var grad = ctx.createLinearGradient(0, 0, 0, GROUND);
      grad.addColorStop(0, rgb(pal[0]));
      grad.addColorStop(1, rgb(pal[1]));
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      /* stars */
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      for (var s = 0; s < 22; s++) {
        var sx = Math.floor(((hash(s) * 640) - camX * 0.08) % W);
        if (sx < 0) sx += W;
        ctx.fillRect(sx, Math.floor(hash(s + 40) * 70), 1, 1);
      }

      drawSkyline(0.2, rgb(pal[2]), GROUND, 3, 30, 78);
      drawSkyline(0.45, rgb(pal[3]), GROUND, 11, 20, 54);
      drawWindows(0.45, "rgba(255,255,255,0.14)", GROUND, 11, 20, 54);

      var accent = rgb(pal[5]);

      /* floor */
      ctx.fillStyle = rgb(pal[4]);
      ctx.fillRect(0, GROUND, W, H - GROUND);
      ctx.fillStyle = accent;
      ctx.fillRect(0, GROUND, W, 1);
      ctx.fillStyle = "rgba(0,0,0,0.25)";
      for (var fx = -((Math.round(camX)) % 16); fx < W; fx += 16) ctx.fillRect(fx, GROUND + 1, 1, H - GROUND);
      ctx.fillRect(0, GROUND + 12, W, 1);

      /* platforms */
      level.platforms.forEach(function (p) {
        var px = Math.round(p.x - camX);
        if (px > W || px + p.w < 0) return;
        ctx.fillStyle = "#0e1630";
        ctx.fillRect(px, p.y, p.w, 7);
        ctx.fillStyle = rgb(pal[4]);
        ctx.fillRect(px, p.y, p.w, 5);
        ctx.fillStyle = accent;
        ctx.fillRect(px, p.y, p.w, 1);
        ctx.fillStyle = "rgba(0,0,0,0.3)";
        for (var t = 8; t < p.w; t += 8) ctx.fillRect(px + t, p.y + 1, 1, 4);
      });

      level.zones.forEach(function (z) { drawGate(z, accent); });
      level.stations.forEach(function (st) {
        var sx = st.x - camX;
        if (sx > -30 && sx < W + 30) drawStation(st, accent);
      });
      level.bugs.forEach(function (b) {
        if (b.x - camX > -20 && b.x - camX < W + 20) drawBug(b);
      });

      drawHero();

      shots.forEach(function (sh) {
        drawGrid(ctx, CARD, Math.round(sh.x - camX), Math.round(sh.y), sh.vx < 0, 6);
      });
      particles.forEach(function (p) {
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x - camX), Math.round(p.y), 2, 2);
      });

      /* energy bar */
      ctx.fillStyle = "#06121f";
      ctx.fillRect(6, 10, 8, 62);
      for (var e = 0; e < 28; e++) {
        ctx.fillStyle = e < hero.hp ? "#f4f4f4" : "#1b2a45";
        ctx.fillRect(8, 12 + (27 - e) * 2, 4, 1);
      }

      /* stage banner */
      if (bannerT > 0 && zoneIdx >= 0) {
        var a = Math.min(1, bannerT / 30, (150 - bannerT) / 20);
        ctx.globalAlpha = a;
        ctx.fillStyle = "rgba(6,18,31,0.72)";
        ctx.fillRect(W / 2 - 74, 28, 148, 30);
        ctx.fillStyle = accent;
        ctx.textAlign = "center";
        ctx.font = "bold 9px 'Courier New', monospace";
        ctx.fillText("STAGE " + (level.zones[zoneIdx].index + 1), W / 2, 41);
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 11px 'Courier New', monospace";
        ctx.fillText(level.zones[zoneIdx].title.toUpperCase(), W / 2, 53);
        ctx.globalAlpha = 1;
      }

      /* first-time prompt */
      if (frame < 360 && !readCount) {
        ctx.fillStyle = "rgba(6,18,31,0.7)";
        ctx.fillRect(W / 2 - 78, H - 22, 156, 12);
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 7px 'Courier New', monospace";
        ctx.textAlign = "center";
        ctx.fillText("RUN RIGHT TO THE FIRST TERMINAL", W / 2, H - 13);
      }
      if (near && near.visited) {
        ctx.fillStyle = "rgba(6,18,31,0.75)";
        ctx.fillRect(W / 2 - 52, H - 22, 104, 12);
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 7px 'Courier New', monospace";
        ctx.textAlign = "center";
        ctx.fillText("PRESS E TO READ AGAIN", W / 2, H - 13);
      }
    }

    /* ---------- sizing and loop ---------- */
    function resize() {
      var box = stageWrap.getBoundingClientRect();
      if (!box.width) return;
      var dpr = window.devicePixelRatio || 1;
      var cssW = Math.min(box.width, box.height * (W / H));
      scale = Math.max(1, Math.floor((cssW * dpr) / W));
      canvas.width = W * scale;
      canvas.height = H * scale;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.imageSmoothingEnabled = false;
    }

    function visible() {
      return host.offsetParent !== null && !document.hidden;
    }

    function tick(now) {
      raf = 0;
      if (!visible()) return;
      if (!last) last = now;
      acc += Math.min(100, now - last);
      last = now;
      if (!panelOpen && isActive()) {
        while (acc >= STEP) { update(); acc -= STEP; }
      } else {
        acc = 0;
      }
      draw();
      raf = window.requestAnimationFrame(tick);
    }

    function start() {
      if (raf || !visible()) return;
      last = 0;
      acc = 0;
      resize();
      raf = window.requestAnimationFrame(tick);
    }

    if (window.ResizeObserver) {
      new ResizeObserver(function () { resize(); start(); }).observe(stageWrap);
    }
    document.addEventListener("visibilitychange", start);
    var watch = window.MutationObserver ? new MutationObserver(start) : null;
    if (watch) watch.observe(document.getElementById("window-resume"), { attributes: true, attributeFilter: ["class"] });

    root.addEventListener("pointerdown", function (event) {
      if (!event.target.closest("button, a, .rg-panel")) root.focus({ preventScroll: true });
    });

    reset();
    zoneIdx = 0;
    syncHud();
    start();

    host._rgFocus = function () {
      root.focus({ preventScroll: true });
      start();
    };
  }

  window.ResumeGame = {
    mount: mount,
    focus: function (host) { if (host && host._rgFocus) host._rgFocus(); }
  };
})();
