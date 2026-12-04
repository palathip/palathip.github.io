/* Desktop shell for the home page (/). Copy comes from /resume.json so it is not forked. */
(function () {
  /* Keep in sync with the mobile @media query in desktop.css. */
  var mobileQuery = window.matchMedia("(max-width: 760px), (max-height: 500px) and (pointer: coarse)");
  var motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  var clock = document.getElementById("clock");
  var stage = document.getElementById("stage");
  var dragging = null;

  function isDesktop() {
    return !mobileQuery.matches;
  }

  function tick() {
    var now = new Date();
    var weekday = now.toLocaleDateString("en-US", { weekday: "short" });
    var month = now.toLocaleDateString("en-US", { month: "short" });
    var time = now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
    clock.textContent = weekday + " " + month + " " + now.getDate() + "  " + time;
    clock.dateTime = now.toISOString();
  }

  /* The clock only shows minutes, so tick on each minute boundary. */
  function scheduleTick() {
    tick();
    window.setTimeout(scheduleTick, 60000 - (Date.now() % 60000) + 50);
  }

  scheduleTick();
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) tick();
  });

  function windows() {
    return Array.prototype.slice.call(document.querySelectorAll(".window"));
  }

  function launchers(id) {
    return Array.prototype.slice.call(document.querySelectorAll('[data-app="' + id + '"]'));
  }

  function frontWindow() {
    return windows()
      .filter(function (win) {
        return win.classList.contains("is-open") && !win.classList.contains("is-min");
      })
      .sort(function (a, b) {
        return (parseInt(b.style.zIndex, 10) || 0) - (parseInt(a.style.zIndex, 10) || 0);
      })[0] || null;
  }

  function syncChrome() {
    var mobile = !isDesktop();
    var front = frontWindow();
    document.body.classList.toggle("has-mobile-app", mobile && !!front);
    windows().forEach(function (win) {
      var visible = mobile ? win === front : win.classList.contains("is-open") && !win.classList.contains("is-min");
      win.classList.toggle("is-mobile-front", mobile && win === front);
      win.toggleAttribute("inert", !visible);
      win.setAttribute("aria-hidden", visible ? "false" : "true");
      win.setAttribute("aria-modal", mobile && win === front ? "true" : "false");
    });
    updateMenubar(front);
  }

  function setLauncher(id, mode) {
    launchers(id).forEach(function (item) {
      if (item.dataset.href) return;
      var running = mode === "open" || mode === "min";
      item.classList.toggle("is-open", running);
      item.classList.toggle("is-min", mode === "min");
      if (item.hasAttribute("aria-expanded")) {
        item.setAttribute("aria-expanded", mode === "open" ? "true" : "false");
      }
      var state = item.querySelector("[data-state]");
      if (state) state.textContent = mode === "min" ? " minimized" : mode === "open" ? " open" : "";
    });
  }

  function bringToFront(win) {
    var ordered = windows().sort(function (a, b) {
      return (parseInt(a.style.zIndex, 10) || 0) - (parseInt(b.style.zIndex, 10) || 0);
    });
    var n = 1;
    ordered.forEach(function (item) {
      if (item !== win) item.style.zIndex = String(n++);
    });
    win.style.zIndex = String(n);
    windows().forEach(function (item) {
      item.classList.toggle("is-focused", item === win);
    });
  }

  function clamp(win, left, top) {
    var sw = stage.clientWidth;
    var sh = stage.clientHeight;
    var w = win.offsetWidth;
    var h = win.offsetHeight;
    var keep = Math.min(160, w);
    left = Math.min(Math.max(left, keep - w), Math.max(0, sw - keep));
    top = Math.min(Math.max(top, 0), Math.max(0, sh - 48));
    return { left: left, top: top };
  }

  function placeWindow(win) {
    var sw = stage.clientWidth;
    var sh = stage.clientHeight;
    var w = win.offsetWidth;
    var h = win.offsetHeight;
    var cascade = Number(win.dataset.cascade || 0);
    var left = Math.max(12, (sw - w) / 2) + cascade;
    var top = Math.max(12, (sh - 100 - h) / 2) + cascade * 0.45;
    var pos = clamp(win, left, top);
    win.style.left = pos.left + "px";
    win.style.top = pos.top + "px";
    win.dataset.placed = "1";
  }

  function focusLauncher(id) {
    var scope = isDesktop() ? [".dock-item", ".desktop-icon"] : [".home-item"];
    var opener = document.querySelector(scope.map(function (cls) {
      return cls + '[data-app="' + id + '"]';
    }).join(", "));
    if (opener) opener.focus();
  }

  function openApp(id) {
    var win = document.getElementById("window-" + id);
    if (!win) return;
    var already = win.classList.contains("is-open") && !win.classList.contains("is-min");
    win.dataset.minToken = "";
    win.classList.remove("is-min", "is-minimizing");
    /* Embedded apps load on first open, not with the page. */
    var frame = win.querySelector("iframe[data-src]");
    if (frame && !frame.getAttribute("src")) frame.src = frame.dataset.src;
    if (!win.dataset.placed && isDesktop()) {
      win.classList.add("is-open");
      placeWindow(win);
    } else {
      win.classList.add("is-open");
    }
    bringToFront(win);
    setLauncher(id, "open");
    syncChrome();
    if (!already) {
      var maxBtn = win.querySelector('[data-action="maximize"]');
      if (maxBtn && !win.classList.contains("is-max")) maxBtn.setAttribute("aria-label", "Maximize " + labelFor(id));
    }
    window.requestAnimationFrame(function () {
      win.focus({ preventScroll: true });
    });
  }

  function labelFor(id) {
    var title = document.getElementById("title-" + id);
    return title ? title.textContent : id;
  }

  function closeApp(win) {
    var id = win.dataset.app;
    if ((window.location.hash === "#" + id || window.location.hash.indexOf("#" + id + "/") === 0) && window.history.replaceState) {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
    win.dataset.minToken = "";
    if (win.classList.contains("is-max")) {
      win.classList.remove("is-max");
      win.style.left = win.dataset.restoreLeft || "";
      win.style.top = win.dataset.restoreTop || "";
      win.style.width = win.dataset.restoreWidth || "";
      win.style.height = win.dataset.restoreHeight || "";
    }
    win.classList.remove("is-open", "is-min", "is-minimizing");
    setLauncher(id, "closed");
    syncChrome();
    focusLauncher(id);
  }

  function finishMinimize(win, token) {
    if (win.dataset.minToken !== String(token)) return;
    win.dataset.minToken = "";
    win.classList.remove("is-minimizing");
    win.classList.add("is-min");
    setLauncher(win.dataset.app, "min");
    syncChrome();
    focusLauncher(win.dataset.app);
  }

  function minimizeApp(win) {
    if (!isDesktop()) {
      closeApp(win);
      return;
    }
    var token = String(Date.now()) + Math.random();
    win.dataset.minToken = token;
    if (motionQuery.matches) {
      finishMinimize(win, token);
      return;
    }
    win.classList.add("is-minimizing");
    function onEnd(event) {
      if (event.target !== win || event.animationName !== "window-out") return;
      win.removeEventListener("animationend", onEnd);
      finishMinimize(win, token);
    }
    win.addEventListener("animationend", onEnd);
    window.setTimeout(function () { finishMinimize(win, token); }, 260);
  }

  function storeRestore(win) {
    win.dataset.restoreLeft = win.style.left;
    win.dataset.restoreTop = win.style.top;
    win.dataset.restoreWidth = win.style.width;
    win.dataset.restoreHeight = win.style.height;
  }

  function toggleMax(win) {
    if (!isDesktop()) return;
    var button = win.querySelector('[data-action="maximize"]');
    var name = labelFor(win.dataset.app);
    if (win.classList.contains("is-max")) {
      win.classList.remove("is-max");
      win.style.left = win.dataset.restoreLeft || "";
      win.style.top = win.dataset.restoreTop || "";
      win.style.width = win.dataset.restoreWidth || "";
      win.style.height = win.dataset.restoreHeight || "";
      if (button) button.setAttribute("aria-label", "Maximize " + name);
    } else {
      storeRestore(win);
      win.style.left = "";
      win.style.top = "";
      win.style.width = "";
      win.style.height = "";
      win.classList.add("is-max");
      if (button) button.setAttribute("aria-label", "Restore " + name);
    }
    bringToFront(win);
    syncChrome();
  }

  windows().forEach(function (win) {
    win.addEventListener("pointerdown", function (event) {
      bringToFront(win);
      if (!event.target.closest("button, a, input, textarea, select")) {
        win.focus({ preventScroll: true });
      }
    });

    win.addEventListener("click", function (event) {
      var button = event.target.closest("[data-action]");
      if (!button || !win.contains(button)) return;
      if (button.dataset.action === "close") closeApp(win);
      if (button.dataset.action === "minimize") minimizeApp(win);
      if (button.dataset.action === "maximize") toggleMax(win);
    });

    var bar = win.querySelector(".titlebar");
    bar.addEventListener("pointerdown", function (event) {
      if (!isDesktop() || event.button !== 0) return;
      if (event.target.closest("button, a")) return;
      if (win.classList.contains("is-max")) return;
      event.preventDefault();
      var rect = win.getBoundingClientRect();
      var stageRect = stage.getBoundingClientRect();
      dragging = {
        win: win,
        dx: event.clientX - rect.left,
        dy: event.clientY - rect.top,
        stageLeft: stageRect.left,
        stageTop: stageRect.top
      };
      bar.setPointerCapture(event.pointerId);
    });

    bar.addEventListener("pointermove", function (event) {
      if (!dragging || dragging.win !== win) return;
      var left = event.clientX - dragging.stageLeft - dragging.dx;
      var top = event.clientY - dragging.stageTop - dragging.dy;
      var pos = clamp(win, left, top);
      win.style.left = pos.left + "px";
      win.style.top = pos.top + "px";
      win.dataset.placed = "1";
      win.dataset.moved = "1";
    });

    function endDrag(event) {
      if (!dragging || dragging.win !== win) return;
      dragging = null;
      if (bar.hasPointerCapture(event.pointerId)) bar.releasePointerCapture(event.pointerId);
    }

    bar.addEventListener("pointerup", endDrag);
    bar.addEventListener("pointercancel", endDrag);
  });


  /* Menu bar: the bold title follows the front window, like the active app on macOS. */
  var menubar = document.getElementById("menubar");
  var appName = document.getElementById("menu-app-name");
  var goList = document.getElementById("menu-go-list");
  var openMenu = null;

  function updateMenubar(front) {
    if (!menubar) return;
    if (appName) appName.textContent = front ? labelFor(front.dataset.app) : "Desktop";
    var pop = menubar.querySelector('[data-menu="app"] .menu-pop');
    if (pop) {
      pop.querySelectorAll("[data-menu-action]").forEach(function (item) {
        var off = !front;
        if (item.dataset.menuAction === "maximize" && front) {
          item.textContent = front.classList.contains("is-max") ? "Restore" : "Zoom";
        }
        if (item.dataset.menuAction === "popout") {
          var link = front && front.querySelector(".titlebar-popout");
          item.hidden = !link;
          if (link) item.href = link.getAttribute("href");
          return;
        }
        item.disabled = off;
        item.setAttribute("aria-disabled", off ? "true" : "false");
      });
    }
    /* Go opens apps and doubles as the window list: ✓ front, ◆ minimized, • open. */
    if (goList) {
      goList.querySelectorAll(".go-item").forEach(function (item) {
        var win = document.getElementById("window-" + item.dataset.openApp);
        var open = !!win && win.classList.contains("is-open");
        var min = open && win.classList.contains("is-min");
        var isFront = !!win && win === front;
        item.setAttribute("aria-checked", isFront ? "true" : "false");
        item.classList.toggle("is-running", open);
        item.classList.toggle("is-min", min);
        var mark = item.querySelector(".menu-mark");
        if (mark) mark.textContent = isFront ? "\u2713" : min ? "\u25C6" : open ? "\u2022" : "";
      });
    }
  }

  function menuItems(menu) {
    return Array.prototype.slice.call(menu.querySelectorAll(".menu-item")).filter(function (item) {
      return !item.hidden && !item.disabled;
    });
  }

  function closeMenus(returnFocus) {
    if (!openMenu) return;
    var title = openMenu.querySelector(".menu-title");
    openMenu.querySelector(".menu-pop").hidden = true;
    openMenu.classList.remove("is-open");
    title.setAttribute("aria-expanded", "false");
    if (returnFocus) title.focus();
    openMenu = null;
  }

  function showMenu(menu, focusFirst) {
    if (openMenu === menu) return;
    closeMenus(false);
    openMenu = menu;
    menu.classList.add("is-open");
    menu.querySelector(".menu-title").setAttribute("aria-expanded", "true");
    menu.querySelector(".menu-pop").hidden = false;
    if (focusFirst) {
      var items = menuItems(menu);
      if (items[0]) items[0].focus();
    }
  }

  if (menubar) {
    var menus = Array.prototype.slice.call(menubar.querySelectorAll(".menu"));
    menus.forEach(function (menu, index) {
      var title = menu.querySelector(".menu-title");
      title.addEventListener("click", function (event) {
        if (openMenu === menu) closeMenus(false);
        else showMenu(menu, event.detail === 0);
      });
      /* Once a menu is open, sliding across the bar switches menus without another click. */
      title.addEventListener("pointerenter", function () {
        if (openMenu && openMenu !== menu) showMenu(menu, false);
      });
      menu.addEventListener("keydown", function (event) {
        var items = menuItems(menu);
        var at = items.indexOf(document.activeElement);
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          if (openMenu !== menu) showMenu(menu, false);
          var step = event.key === "ArrowDown" ? 1 : -1;
          var next = items[(at + step + items.length) % items.length] || items[0];
          if (next) next.focus();
        } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          var target = menus[(index + (event.key === "ArrowRight" ? 1 : -1) + menus.length) % menus.length];
          if (openMenu) showMenu(target, true);
          else target.querySelector(".menu-title").focus();
        }
      });
    });

    menubar.addEventListener("click", function (event) {
      var item = event.target.closest(".menu-item");
      if (!item || item.disabled) return;
      var action = item.dataset.menuAction;
      var front = frontWindow();
      if (action && action !== "popout") {
        if (!front) return;
        if (action === "close") closeApp(front);
        if (action === "minimize") minimizeApp(front);
        if (action === "maximize") toggleMax(front);
      }
      closeMenus(false);
    });

    document.addEventListener("pointerdown", function (event) {
      if (openMenu && !openMenu.contains(event.target)) closeMenus(false);
    });

    /* Capture phase, so Escape closes the menu before it reaches the window shortcuts. */
    document.addEventListener("keydown", function (event) {
      if (event.key !== "Escape" || !openMenu) return;
      event.preventDefault();
      event.stopPropagation();
      closeMenus(true);
    }, true);

    window.addEventListener("blur", function () { closeMenus(false); });
  }


  /* Dock magnification: icons near the pointer grow and push their neighbours apart. */
  (function () {
    var dock = document.querySelector(".dock");
    var fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    if (!dock) return;
    var items = Array.prototype.slice.call(dock.querySelectorAll(".dock-item"));
    var RANGE = 150;
    var BOOST = 0.55;
    var frame = 0;
    var pointerX = null;

    function apply() {
      frame = 0;
      items.forEach(function (item) {
        var scale = 1;
        if (pointerX !== null) {
          var rect = item.getBoundingClientRect();
          var d = Math.abs(pointerX - (rect.left + rect.width / 2));
          if (d < RANGE) scale = 1 + BOOST * Math.cos((d / RANGE) * (Math.PI / 2));
        }
        item.style.setProperty("--mag", scale.toFixed(3));
      });
    }

    dock.addEventListener("pointermove", function (event) {
      if (!fine.matches || motionQuery.matches || event.pointerType !== "mouse") return;
      pointerX = event.clientX;
      dock.classList.add("is-magnifying");
      if (!frame) frame = window.requestAnimationFrame(apply);
    });

    dock.addEventListener("pointerleave", function () {
      pointerX = null;
      dock.classList.remove("is-magnifying");
      if (!frame) frame = window.requestAnimationFrame(apply);
    });
  })();

  document.querySelectorAll(".dock-item, .home-item, .desktop-icon").forEach(function (item) {
    if (item.tagName === "A") return;
    item.addEventListener("click", function (event) {
      openApp(item.dataset.app);
      /* Mouse clicks leave :focus-visible on the dock item, which keeps the tooltip stuck. */
      if (event.detail) item.blur();
    });
  });

  document.addEventListener("click", function (event) {
    var button = event.target.closest("[data-copy]");
    if (!button) return;
    var text = button.getAttribute("data-copy");
    var mark = function (ok) {
      button.textContent = ok ? "Copied!" : "Copy";
      button.classList.toggle("is-copied", ok);
      window.setTimeout(function () {
        button.textContent = "Copy";
        button.classList.remove("is-copied");
      }, 1500);
    };
    function fallback() {
      var area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.left = "-9999px";
      document.body.appendChild(area);
      area.select();
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (err) { ok = false; }
      area.remove();
      mark(ok);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { mark(true); }, fallback);
    } else {
      fallback();
    }
  });

  document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape") return;
    if (lightboxOpen()) {
      event.preventDefault();
      closeLightbox();
      return;
    }
    var win = frontWindow();
    if (!win) return;
    event.preventDefault();
    closeApp(win);
  });

  document.addEventListener("click", function (event) {
    var opener = event.target.closest("[data-open-app]");
    if (!opener) return;
    openApp(opener.getAttribute("data-open-app"));
  });

  /* Clicks inside an embedded app never reach this document; raise its window when it takes focus. */
  window.addEventListener("blur", function () {
    window.setTimeout(function () {
      var active = document.activeElement;
      if (!active || active.tagName !== "IFRAME") return;
      var win = active.closest(".window");
      if (win && win.classList.contains("is-open")) bringToFront(win);
    }, 0);
  });

  /* Keep open windows reachable after the viewport changes size. */
  function reclampWindows() {
    if (!isDesktop()) return;
    windows().forEach(function (win) {
      if (!win.classList.contains("is-open") || win.classList.contains("is-max")) return;
      if (!win.dataset.placed) {
        if (!win.classList.contains("is-min")) placeWindow(win);
        return;
      }
      /* Pull the window fully back into view when it fits, then apply the drag limits. */
      var left = Math.min(parseFloat(win.style.left) || 0, Math.max(0, stage.clientWidth - win.offsetWidth));
      var top = Math.min(parseFloat(win.style.top) || 0, Math.max(0, stage.clientHeight - win.offsetHeight));
      var pos = clamp(win, left, top);
      win.style.left = pos.left + "px";
      win.style.top = pos.top + "px";
    });
  }

  var resizeFrame = 0;
  window.addEventListener("resize", function () {
    if (resizeFrame) return;
    resizeFrame = window.requestAnimationFrame(function () {
      resizeFrame = 0;
      reclampWindows();
    });
  });

  mobileQuery.addEventListener("change", function () {
    windows().forEach(function (win) { win.classList.remove("is-minimizing"); });
    syncChrome();
    reclampWindows();
  });

  /* Hide a third-party icon that fails to load instead of showing a broken image. */
  document.addEventListener("error", function (event) {
    var img = event.target;
    if (img && img.tagName === "IMG" && img.closest(".window-body")) img.style.display = "none";
  }, true);

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function safeUrl(url) {
    var value = String(url || "").trim();
    if (/^https?:\/\//i.test(value) || /^mailto:/i.test(value)) return value;
    return "";
  }

  function formatDate(iso) {
    return new Date(iso).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
  }

  function formatRange(start, end) {
    var startLabel = formatDate(start);
    if (!end) return startLabel + " - Present";
    var endLabel = formatDate(end);
    return startLabel === endLabel ? startLabel : startLabel + " - " + endLabel;
  }

  function pictureSrc(picture) {
    var value = String(picture || "");
    var local = value.match(/^(?:https?:\/\/[^/]+)?\/?(images\/profile\.png)$/);
    /* Same picture as images/profile.png (kept for resume.json readers), about a tenth of the bytes. */
    if (local) return new URL("/images/profile-460.webp", window.location.href).href;
    if (value) return value;
    return new URL("/images/profile-460.webp", window.location.href).href;
  }

  function highlightHtml(text) {
    var source = String(text);
    var labeled = source.match(/^(website|linebot):\s+(\S.*)$/);
    if (labeled) {
      var value = labeled[2].trim();
      if (/^https?:\/\//i.test(value)) {
        return escapeHtml(labeled[1]) + ': <a href="' + escapeHtml(value) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(value) + "</a>";
      }
      return escapeHtml(source);
    }
    var pattern = /([A-Za-z][\w.+-]*)\s*:\s*(https?:\/\/[^\s,)]+)/g;
    var html = "";
    var last = 0;
    var match;
    while ((match = pattern.exec(source))) {
      html += escapeHtml(source.slice(last, match.index));
      html += '<a href="' + escapeHtml(match[2]) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(match[1]) + "</a>";
      last = match.index + match[0].length;
    }
    if (!last) return escapeHtml(source);
    return html + escapeHtml(source.slice(last));
  }

  function hostOf(url) {
    try {
      var u = new URL(url);
      return u.host.replace(/^www\./, "") + (u.pathname.length > 1 ? u.pathname.replace(/\/$/, "") : "");
    } catch (e) { return String(url || ""); }
  }

  function monthsBetween(start, end) {
    var a = new Date(start + "T00:00:00Z");
    var b = end ? new Date(end + "T00:00:00Z") : new Date();
    var m = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth());
    if (b.getUTCDate() >= a.getUTCDate()) m += 1;
    return Math.max(1, m);
  }

  function durationText(start, end) {
    if (!start) return "";
    var total = monthsBetween(start, end);
    var y = Math.floor(total / 12);
    var m = total % 12;
    var parts = [];
    if (y) parts.push(y + (y > 1 ? " yrs" : " yr"));
    if (m) parts.push(m + (m > 1 ? " mos" : " mo"));
    return parts.join(" ");
  }

  function dateBlock(start, end, withDuration) {
    if (!start) return "";
    var dur = withDuration ? durationText(start, end) : "";
    return '<p class="entry-date">' + escapeHtml(formatRange(start, end)) +
      (dur ? '<span class="entry-dur">' + escapeHtml(dur) + "</span>" : "") + "</p>";
  }

  /* When every highlight is "website: https://..." (or "linebot: ..."), they become an
     even grid of site tiles. Links on the same host share one tile with numbered links. */
  function highlightsBlock(items) {
    if (!items || !items.length) return "";
    var links = items.map(function (text) {
      var m = String(text).match(/^(website|linebot):\s+(https?:\/\/\S+)$/i);
      return m && safeUrl(m[2]) ? { kind: m[1].toLowerCase(), url: m[2] } : null;
    });
    if (!links.every(Boolean)) return bulletList(items, highlightHtml);
    var groups = [];
    links.forEach(function (link) {
      var key = link.kind === "linebot" ? link.url : siteKey(link.url);
      var group = groups.filter(function (g) { return g.key === key; })[0];
      if (group) group.urls.push(link.url);
      else groups.push({ key: key, label: link.kind === "linebot" ? "LINE Bot" : key, urls: [link.url] });
    });
    return '<div class="site-grid">' + groups.map(function (g) {
      if (g.urls.length === 1) {
        return '<a class="site" href="' + escapeHtml(g.urls[0]) + '" target="_blank" rel="noopener noreferrer" title="' + escapeHtml(g.urls[0]) + '">' +
          '<span class="site-name">' + escapeHtml(g.label) + '</span><span class="site-go" aria-hidden="true">↗</span></a>';
      }
      return '<div class="site site-multi"><span class="site-name">' + escapeHtml(g.label) + '</span><span class="site-parts">' +
        g.urls.map(function (url, i) {
          return '<a href="' + escapeHtml(url) + '" target="_blank" rel="noopener noreferrer" title="' + escapeHtml(url) + '" aria-label="' + escapeHtml(g.label + " site " + (i + 1)) + '">' + (i + 1) + "</a>";
        }).join("") + "</span></div>";
    }).join("") + "</div>";
  }

  function siteKey(url) {
    try { return new URL(url).hostname.replace(/^www\./, ""); } catch (e) { return String(url); }
  }

  function bulletList(items, renderItem) {
    if (!items || !items.length) return "";
    return "<ul class=\"highlights\">" + items.map(function (item) {
      return "<li>" + renderItem(item) + "</li>";
    }).join("") + "</ul>";
  }

  var socialIcons = {
    Github: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/></svg>',
    Gitlab: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M23.955 13.587l-1.342-4.135-2.664-8.189c-.135-.423-.73-.423-.867 0L16.418 9.45H7.582L4.919 1.263c-.135-.423-.73-.423-.867 0L1.388 9.452.045 13.587c-.121.375.014.789.331 1.023L12 23.054l11.624-8.443c.318-.235.453-.647.331-1.024"/></svg>',
    LinkedIn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>',
    Youtube: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>'
  };

  function profilesHtml(profiles) {
    if (!profiles || !profiles.length) return "";
    return '<div class="profiles">' + profiles.map(function (profile) {
      var href = safeUrl(profile.url);
      if (!href) return "";
      var icon = socialIcons[profile.network] || "<span>" + escapeHtml(String(profile.network || "?").charAt(0)) + "</span>";
      return '<a class="profile" href="' + escapeHtml(href) + '" target="_blank" rel="noopener noreferrer" aria-label="' + escapeHtml(profile.network) + '">' + icon + "</a>";
    }).join("") + "</div>";
  }

  function chipsHtml(basics) {
    var chips = "";
    if (basics.email) {
      var mail = safeUrl("mailto:" + basics.email);
      chips += '<a class="chip" href="' + escapeHtml(mail) + '">' + escapeHtml(basics.email) + "</a>";
    }
    if (basics.phone) chips += '<a class="chip" href="tel:' + escapeHtml(String(basics.phone).replace(/[^\d+]/g, "")) + '">' + escapeHtml(basics.phone) + "</a>";
    if (basics.location) {
      chips += '<span class="chip">' + escapeHtml(basics.location.city) + ", " + escapeHtml(basics.location.region) + "</span>";
    }
    return chips ? '<div class="chips">' + chips + "</div>" : "";
  }

  function projectSiteHtml(project) {
    var projectSite = project.website || project.url || "";
    var internal = /internal/i.test(projectSite) || /internal/i.test(project.name || "");
    if (internal) return '<p class="entry-site">website: <strong class="internal">INTERNAL SITE</strong></p>';
    if (!projectSite) return "";
    var label = project.websiteLabel || (projectSite === "https://kcc.gg/n06h" ? "UCHOOSE APP" : projectSite);
    var href = safeUrl(projectSite);
    if (!href) return '<p class="entry-site">website: ' + escapeHtml(label) + "</p>";
    return '<p class="entry-site">website: <a href="' + escapeHtml(href) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(label) + "</a></p>";
  }

  function ageInYears(now) {
    var today = now || new Date();
    var age = today.getFullYear() - 1991;
    var month = today.getMonth();
    var day = today.getDate();
    if (month < 7 || (month === 7 && day < 7)) age -= 1;
    return age;
  }

  function currentRole(data) {
    var newest = (data.work || []).reduce(function (best, item) {
      if (!best) return item;
      return String(item.startDate || "") > String(best.startDate || "") ? item : best;
    }, null);
    return newest && newest.position ? newest.position : "";
  }

  function locationText(location) {
    if (!location) return "";
    return [location.city, location.countryCode].filter(Boolean).join(", ");
  }

  function renderAbout(data) {
    var basics = data.basics || {};
    var name = basics.name || "";
    return '' +
      '<div class="about-mac">' +
        '<img class="about-mac-photo" src="' + escapeHtml(pictureSrc(basics.picture)) + '" alt="Portrait of ' + escapeHtml(name) + '" width="168" height="168" draggable="false">' +
        '<h3 class="about-mac-name">' + escapeHtml(name) + "</h3>" +
        '<p class="about-mac-tagline">I\'m an Ordinary Man. :)</p>' +
        '<dl class="about-mac-specs">' +
          "<div><dt>Role</dt><dd>" + escapeHtml(currentRole(data)) + "</dd></div>" +
          (locationText(basics.location) ? "<div><dt>Location</dt><dd>" + escapeHtml(locationText(basics.location)) + "</dd></div>" : "") +
          "<div><dt>Age</dt><dd>" + escapeHtml(ageInYears()) + "</dd></div>" +
          "<div><dt>Gender</dt><dd>Male</dd></div>" +
          "<div><dt>MBTI</dt><dd>ISFP</dd></div>" +
        "</dl>" +
        '<button type="button" class="about-mac-more" data-open-app="resume">More Info...</button>' +
        '<p class="about-mac-footer">I WORK WITH YOU, NOT FOR YOU</p>' +
      "</div>";
  }

  var gameSections = [];

  function renderResume(data) {
    var basics = data.basics || {};
    var jobs = (data.work || []).filter(function (item) { return item.name !== "Freelance"; })
      .sort(function (a, b) { return String(b.startDate || "").localeCompare(String(a.startDate || "")); });
    var freelance = (data.work || []).filter(function (item) { return item.name === "Freelance"; });
    var current = jobs.filter(function (item) { return !item.endDate; })[0];

    function urlLink(url, label) {
      var href = safeUrl(url);
      return href ? '<a class="entry-url" href="' + escapeHtml(href) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(label || hostOf(href)) + "</a>" : "";
    }

    /* A project whose "entity" names a job is shown inside that job's entry. */
    var allProjects = data.projects || [];
    var jobNames = (data.work || []).map(function (item) { return item.name; });
    function projectHtml(project, nested) {
      return '' +
        '<article class="' + (nested ? "entry-project" : "entry") + '"><div class="entry-top"><div>' +
          (nested ? '<h5 class="entry-project-title">' : '<h4 class="entry-title">') + escapeHtml(project.name) + (nested ? "</h5>" : "</h4>") +
          projectSiteHtml(project) +
        "</div>" + dateBlock(project.startDate, project.endDate, !nested) + "</div>" +
        (project.description ? '<p class="entry-summary">' + escapeHtml(project.description) + "</p>" : "") +
        (project.highlights && project.highlights.length ? '<div class="tags entry-tags">' + project.highlights.map(function (h) { return '<span class="tag">' + escapeHtml(h) + "</span>"; }).join("") + "</div>" : "") +
        "</article>";
    }

    var workItems = jobs.concat(freelance).map(function (item) {
      var own = allProjects.filter(function (project) { return project.entity === item.name; });
      return { title: item.name, html: '' +
        '<article class="entry">' +
          '<div class="entry-top"><div>' +
            '<h4 class="entry-title">' + escapeHtml(item.name) + (item === current ? '<span class="entry-badge">Current</span>' : "") + "</h4>" +
            (item.position ? '<p class="entry-role">' + escapeHtml(item.position) + "</p>" : "") +
            urlLink(item.url) +
          "</div>" + dateBlock(item.startDate, item.endDate, true) + "</div>" +
          (item.summary ? '<p class="entry-summary">' + escapeHtml(item.summary) + "</p>" : "") +
          highlightsBlock(item.highlights) +
          (own.length ? '<div class="entry-projects">' + own.map(function (project) { return projectHtml(project, true); }).join("") + "</div>" : "") +
        "</article>" };
    });
    var work = workItems.map(function (item) { return item.html; }).join("");

    var education = (data.education || []).map(function (item) {
      return '' +
        '<article class="entry"><div class="entry-top"><div>' +
          '<h4 class="entry-title">' + escapeHtml(item.institution) + "</h4>" +
          '<p class="entry-role">' + escapeHtml([item.studyType, item.area].filter(Boolean).join(" · ")) + "</p>" +
        "</div>" + dateBlock(item.startDate, item.endDate, false) + "</div>" +
        bulletList(item.courses, escapeHtml) +
        "</article>";
    }).join("");

    var skills = (data.skills || []).map(function (skill) {
      var names = (skill.keywords || []).filter(function (keyword) { return typeof keyword === "string"; });
      return '<section class="skill-card"><h4>' + escapeHtml(skill.name) + '<span class="skill-count">' + names.length + '</span></h4><div class="tags">' +
        names.map(function (keyword) { return '<span class="tag">' + escapeHtml(keyword) + "</span>"; }).join("") +
        "</div></section>";
    }).join("");

    var projects = allProjects.filter(function (project) { return jobNames.indexOf(project.entity) < 0; })
      .map(function (project) { return projectHtml(project, false); }).join("");

    var volunteer = (data.volunteer || []).map(function (item) {
      var links = (item.highlights || []).filter(function (h) { return safeUrl(h); });
      return '' +
        '<article class="entry"><div class="entry-top"><div>' +
          '<h4 class="entry-title">' + escapeHtml(item.organization) + "</h4>" +
          '<p class="entry-role">' + escapeHtml(item.position) + "</p>" +
          urlLink(item.url) +
        "</div>" + dateBlock(item.startDate, item.endDate, false) + "</div>" +
        (item.summary ? '<p class="entry-summary">' + escapeHtml(item.summary) + "</p>" : "") +
        (links.length ? '<div class="link-pills">' + links.map(function (h) {
          return '<a class="link-pill" href="' + escapeHtml(h) + '" target="_blank" rel="noopener noreferrer">' + (/youtu/i.test(h) ? "Watch video" : escapeHtml(hostOf(h))) + "</a>";
        }).join("") + "</div>" : "") +
        "</article>";
    }).join("");

    var publications = (data.publications || []).map(function (item) {
      var release = item.releaseDate ? formatDate(item.releaseDate) : "";
      return '' +
        '<article class="entry"><div class="entry-top"><div>' +
          '<h4 class="entry-title">' + escapeHtml(item.name) + "</h4>" +
          '<p class="entry-role">' + escapeHtml(item.publisher) + "</p>" +
          urlLink(item.url, "Read paper") +
        "</div>" + (release ? '<p class="entry-date">' + escapeHtml(release) + "</p>" : "") + "</div>" +
        (item.summary && item.summary !== item.name ? '<p class="entry-summary">' + escapeHtml(item.summary) + "</p>" : "") +
        "</article>";
    }).join("");

    /* Education, publications and volunteering share one Background section. */
    var background = [["Education", education], ["Publications", publications], ["Volunteer", volunteer]]
      .filter(function (part) { return part[1]; })
      .map(function (part) { return '<h4 class="sub-title">' + part[0] + "</h4>" + part[1]; }).join("");

    var sections = [
      ["about", "About", basics.summary ? '<p class="about-summary">' + escapeHtml(basics.summary) + "</p>" : ""],
      ["work", "Experience", work, workItems],
      ["skills", "Skills", skills ? '<div class="skills">' + skills + "</div>" : ""],
      ["projects", "Projects", projects],
      ["background", "Background", background]
    ].filter(function (sec) { return sec[2]; });

    /* The game mode walks the same sections; the last stage is the contact card. */
    gameSections = sections.map(function (sec) {
      return { id: sec[0], title: sec[1], html: sec[2], items: sec[3] || null };
    });
    gameSections.push({ id: "contact", title: "Contact", html: '<div class="resume-contact">' + chipsHtml(basics) + profilesHtml(basics.profiles) + "</div>", items: null });

    return '' +
      '<div class="resume-layout">' +
        '<nav class="resume-side" aria-label="Resume sections">' +
          sections.map(function (sec, i) {
            return '<button type="button" class="resume-side-item' + (i === 0 ? " is-active" : "") + '" data-resume-jump="rs-' + sec[0] + '"' + (i === 0 ? ' aria-current="true"' : "") + ">" + sec[1] + "</button>";
          }).join("") +
        "</nav>" +
        '<div class="resume-main">' +
          '<header class="resume-head">' +
            '<img class="resume-photo" src="' + escapeHtml(pictureSrc(basics.picture)) + '" alt="" width="96" height="96">' +
            '<div><h3 class="resume-name">' + escapeHtml(basics.name) + "</h3>" +
            '<p class="resume-label">' + escapeHtml(basics.label) + (current ? ' <span class="resume-at">at ' + escapeHtml(current.name.replace(/\s+(Company\s+)?(Limited|Ltd\.?)$/i, "")) + "</span>" : "") + "</p>" +
            chipsHtml(basics) + profilesHtml(basics.profiles) + "</div></header>" +
          sections.map(function (sec) {
            return '<section class="resume-sec" id="rs-' + sec[0] + '" aria-labelledby="rs-' + sec[0] + '-h"><h3 class="block-title" id="rs-' + sec[0] + '-h">' + sec[1] + "</h3>" + sec[2] + "</section>";
          }).join("") +
        "</div>" +
      "</div>";
  }

  function showLoadError() {
    var message = "The resume data could not be loaded.";
    document.getElementById("about-body").textContent = message;
    document.getElementById("resume-body").textContent = message;
  }


  /* QR Payment lightbox: enlarge a slip, step between the two, and save the image. */
  var lightbox = document.getElementById("qr-lightbox");
  var lightboxImg = document.getElementById("qr-lightbox-image");
  var lightboxSave = document.getElementById("qr-lightbox-save");
  var qrTriggers = Array.prototype.slice.call(document.querySelectorAll("#window-qr .pay-qr"));
  var lightboxIndex = 0;
  var lightboxReturn = null;
  var swipeStartX = null;

  function lightboxOpen() {
    return !!(lightbox && lightbox.classList.contains("is-open"));
  }

  function filenameFromSrc(src) {
    try {
      var path = new URL(src, window.location.href).pathname;
      return path.split("/").pop() || "qr-payment.png";
    } catch (err) {
      return "qr-payment.png";
    }
  }

  function focusableInLightbox() {
    return Array.prototype.slice.call(lightbox.querySelectorAll("button, a[href]"));
  }

  function showLightbox(index) {
    if (!qrTriggers.length) return;
    lightboxIndex = (index + qrTriggers.length) % qrTriggers.length;
    var trigger = qrTriggers[lightboxIndex];
    var src = trigger.currentSrc || trigger.getAttribute("src");
    var name = trigger.getAttribute("data-channel") || "QR Payment";
    lightboxImg.src = src;
    lightboxImg.alt = trigger.alt || name;
    lightbox.setAttribute("aria-label", name);
    lightboxSave.href = src;
    lightboxSave.setAttribute("download", filenameFromSrc(src));
    lightbox.classList.add("is-open");
    lightbox.setAttribute("aria-hidden", "false");
    document.body.classList.add("has-lightbox");
    window.requestAnimationFrame(function () {
      var closeBtn = lightbox.querySelector(".qr-lightbox-close");
      if (closeBtn) closeBtn.focus();
    });
  }

  function openLightbox(index, trigger) {
    lightboxReturn = trigger || document.activeElement;
    showLightbox(index);
  }

  function closeLightbox() {
    if (!lightboxOpen()) return;
    lightbox.classList.remove("is-open");
    lightbox.setAttribute("aria-hidden", "true");
    document.body.classList.remove("has-lightbox");
    lightboxImg.removeAttribute("src");
    var back = lightboxReturn;
    lightboxReturn = null;
    if (back && typeof back.focus === "function") {
      window.requestAnimationFrame(function () {
        back.focus({ preventScroll: true });
      });
    }
  }

  qrTriggers.forEach(function (img, index) {
    img.addEventListener("click", function () {
      openLightbox(index, img);
    });
    img.addEventListener("keydown", function (event) {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      openLightbox(index, img);
    });
  });

  if (lightbox) {
    lightbox.addEventListener("click", function (event) {
      var action = event.target.closest("[data-lightbox-action]");
      if (!action || !lightbox.contains(action)) return;
      var name = action.getAttribute("data-lightbox-action");
      if (name === "close") closeLightbox();
      else if (name === "prev") showLightbox(lightboxIndex - 1);
      else if (name === "next") showLightbox(lightboxIndex + 1);
    });

    lightboxSave.addEventListener("click", function (event) {
      var url = lightboxSave.getAttribute("href");
      if (!url || url === "#") return;
      event.preventDefault();
      var name = lightboxSave.getAttribute("download") || filenameFromSrc(url);
      fetch(url).then(function (response) {
        if (!response.ok) throw new Error("save");
        return response.blob();
      }).then(function (blob) {
        var objectUrl = URL.createObjectURL(blob);
        var link = document.createElement("a");
        link.href = objectUrl;
        link.download = name;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(function () { URL.revokeObjectURL(objectUrl); }, 1000);
      }).catch(function () {
        window.open(url, "_blank", "noopener");
      });
    });

    lightbox.addEventListener("touchstart", function (event) {
      if (event.changedTouches.length !== 1) return;
      swipeStartX = event.changedTouches[0].clientX;
    }, { passive: true });

    lightbox.addEventListener("touchend", function (event) {
      if (swipeStartX == null || event.changedTouches.length !== 1) {
        swipeStartX = null;
        return;
      }
      var dx = event.changedTouches[0].clientX - swipeStartX;
      swipeStartX = null;
      if (Math.abs(dx) < 50) return;
      if (dx > 0) showLightbox(lightboxIndex - 1);
      else showLightbox(lightboxIndex + 1);
    }, { passive: true });

    document.addEventListener("touchmove", function (event) {
      if (!lightboxOpen()) return;
      event.preventDefault();
    }, { passive: false });

    document.addEventListener("keydown", function (event) {
      if (!lightboxOpen()) return;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        showLightbox(lightboxIndex - 1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        showLightbox(lightboxIndex + 1);
      } else if (event.key === "Tab") {
        var nodes = focusableInLightbox();
        if (!nodes.length) return;
        var first = nodes[0];
        var last = nodes[nodes.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    });
  }

  /* ---------- Resume: section sidebar, share menu, deep link, print ---------- */
  var SHARE_URL = "https://palathip.github.io/#resume";
  var SHARE_TITLE = "Palathip Wuttiprayoon — Resume";
  var resumeBody = document.getElementById("resume-body");

  function setupResumeNav() {
    var side = resumeBody.querySelector(".resume-side");
    if (!side) return;
    var items = Array.prototype.slice.call(side.querySelectorAll("[data-resume-jump]"));
    var secs = items.map(function (btn) { return document.getElementById(btn.dataset.resumeJump); });
    var ticking = false;
    function mark(id) {
      items.forEach(function (btn) {
        var on = btn.dataset.resumeJump === id;
        btn.classList.toggle("is-active", on);
        if (on) btn.setAttribute("aria-current", "true"); else btn.removeAttribute("aria-current");
      });
    }
    function update() {
      ticking = false;
      var top = resumeBody.getBoundingClientRect().top + 48;
      var currentId = secs[0] && secs[0].id;
      secs.forEach(function (sec) { if (sec && sec.getBoundingClientRect().top <= top) currentId = sec.id; });
      if (resumeBody.scrollTop + resumeBody.clientHeight >= resumeBody.scrollHeight - 4 && secs.length) currentId = secs[secs.length - 1].id;
      mark(currentId);
    }
    resumeBody.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; window.requestAnimationFrame(update); }
    }, { passive: true });
    side.addEventListener("click", function (event) {
      var btn = event.target.closest("[data-resume-jump]");
      if (!btn) return;
      var sec = document.getElementById(btn.dataset.resumeJump);
      if (!sec) return;
      var offset = sec.getBoundingClientRect().top - resumeBody.getBoundingClientRect().top + resumeBody.scrollTop - 12;
      resumeBody.scrollTo({ top: btn === items[0] ? 0 : offset, behavior: motionQuery.matches ? "auto" : "smooth" });
      mark(sec.id);
    });
  }

  var sharePop = document.getElementById("share-pop");
  var shareScrim = document.getElementById("share-scrim");
  var shareBtn = document.getElementById("resume-share");
  var shareToast = document.getElementById("share-toast");
  var shareQr = document.getElementById("share-qr");
  var qrReady = null;
  var toastTimer = null;
  var shareTargets = {
    line: "https://social-plugins.line.me/lineit/share?url={u}",
    facebook: "https://www.facebook.com/sharer/sharer.php?u={u}",
    linkedin: "https://www.linkedin.com/sharing/share-offsite/?url={u}",
    x: "https://twitter.com/intent/tweet?url={u}&text={t}",
    email: "mailto:?subject={t}&body={t}%0A{u}"
  };

  function showToast(text) {
    shareToast.textContent = text;
    shareToast.classList.add("is-on");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { shareToast.classList.remove("is-on"); }, 1800);
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve) {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); } catch (e) { /* ignore */ }
      ta.remove();
      resolve();
    });
  }

  function shareItems() {
    return Array.prototype.slice.call(sharePop.querySelectorAll(".share-item")).filter(function (el) { return !el.hidden; });
  }

  function placeSharePop() {
    if (!isDesktop()) {
      sharePop.style.left = "";
      sharePop.style.top = "";
      return;
    }
    var r = shareBtn.getBoundingClientRect();
    var w = sharePop.offsetWidth;
    sharePop.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, r.right - w)) + "px";
    sharePop.style.top = (r.bottom + 6) + "px";
  }

  function openShare() {
    sharePop.querySelector('[data-share="native"]').hidden = !navigator.share;
    Array.prototype.forEach.call(sharePop.querySelectorAll("a[data-share]"), function (a) {
      a.href = shareTargets[a.dataset.share].replace(/\{u\}/g, encodeURIComponent(SHARE_URL)).replace(/\{t\}/g, encodeURIComponent(SHARE_TITLE));
    });
    sharePop.hidden = false;
    shareScrim.hidden = isDesktop();
    placeSharePop();
    shareBtn.setAttribute("aria-expanded", "true");
    window.requestAnimationFrame(function () {
      sharePop.classList.add("is-open");
      var first = shareItems()[0];
      if (first) first.focus({ preventScroll: true });
    });
  }

  function closeShare(returnFocus) {
    if (sharePop.hidden) return;
    sharePop.classList.remove("is-open");
    sharePop.hidden = true;
    shareScrim.hidden = true;
    shareQr.hidden = true;
    sharePop.querySelector('[data-share="qr"]').setAttribute("aria-expanded", "false");
    shareBtn.setAttribute("aria-expanded", "false");
    if (returnFocus) shareBtn.focus({ preventScroll: true });
  }

  function loadQr() {
    if (window.qrcode) return Promise.resolve();
    if (qrReady) return qrReady;
    qrReady = new Promise(function (resolve, reject) {
      var script = document.createElement("script");
      script.src = "/vendor/qrcode.min.js";
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
    return qrReady;
  }

  function toggleQr(btn) {
    var show = shareQr.hidden;
    shareQr.hidden = !show;
    btn.setAttribute("aria-expanded", String(show));
    if (!show) return;
    var box = document.getElementById("share-qr-code");
    loadQr().then(function () {
      var qr = window.qrcode(0, "M");
      qr.addData(SHARE_URL);
      qr.make();
      box.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
    }).catch(function () { box.textContent = "QR code unavailable"; });
    placeSharePop();
  }

  if (shareBtn && sharePop) {
    shareBtn.addEventListener("click", function () {
      if (sharePop.hidden) openShare(); else closeShare(true);
    });
    shareScrim.addEventListener("click", function () { closeShare(true); });
    sharePop.addEventListener("click", function (event) {
      var item = event.target.closest(".share-item");
      if (!item) return;
      var kind = item.dataset.share;
      if (kind === "copy") {
        event.preventDefault();
        copyText(SHARE_URL).then(function () { showToast("Link copied"); });
        closeShare(true);
      } else if (kind === "qr") {
        event.preventDefault();
        toggleQr(item);
      } else if (kind === "native") {
        event.preventDefault();
        closeShare(false);
        navigator.share({ title: SHARE_TITLE, url: SHARE_URL }).catch(function () { /* cancelled */ });
      } else if (kind !== "email" && isDesktop()) {
        event.preventDefault();
        window.open(item.href, "share", "width=620,height=640,noopener");
        closeShare(false);
      } else {
        window.setTimeout(function () { closeShare(false); }, 0);
      }
    });
    document.addEventListener("pointerdown", function (event) {
      if (sharePop.hidden || !isDesktop()) return;
      if (!sharePop.contains(event.target) && !shareBtn.contains(event.target)) closeShare(false);
    });
    /* Capture phase, so Escape closes the menu before it closes the window. */
    document.addEventListener("keydown", function (event) {
      if (sharePop.hidden) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closeShare(true);
        return;
      }
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        var list = shareItems();
        var i = list.indexOf(document.activeElement);
        event.preventDefault();
        var next = event.key === "ArrowDown" ? (i + 1) % list.length : (i - 1 + list.length) % list.length;
        list[next].focus();
      }
      if (event.key === "Tab") closeShare(false);
    }, true);
    window.addEventListener("resize", function () { if (!sharePop.hidden) placeSharePop(); });
  }

  var printBtn = document.getElementById("resume-print");
  var printRoot = document.getElementById("print-root");
  if (printBtn && printRoot) {
    printBtn.addEventListener("click", function () {
      var main = resumeBody.querySelector(".resume-main");
      printRoot.innerHTML = main ? main.innerHTML : resumeBody.innerHTML;
      document.body.classList.add("print-resume");
      window.print();
    });
    window.addEventListener("afterprint", function () {
      document.body.classList.remove("print-resume");
      printRoot.innerHTML = "";
    });
  }

  /* Phone home screen: island button that switches between Desktop and the classic site. */
  var islandBtn = document.getElementById("island-btn");
  var islandMenu = document.getElementById("island-menu");
  if (islandBtn && islandMenu) {
    var setIsland = function (open, returnFocus) {
      islandMenu.hidden = !open;
      islandBtn.setAttribute("aria-expanded", open ? "true" : "false");
      if (open) {
        var first = islandMenu.querySelector(".island-item");
        if (first) first.focus({ preventScroll: true });
      } else if (returnFocus) {
        islandBtn.focus({ preventScroll: true });
      }
    };
    islandBtn.addEventListener("click", function () { setIsland(islandMenu.hidden); });
    document.addEventListener("pointerdown", function (event) {
      if (!islandMenu.hidden && !event.target.closest("#island")) setIsland(false);
    });
    document.addEventListener("keydown", function (event) {
      if (islandMenu.hidden) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setIsland(false, true);
      } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        var items = Array.prototype.slice.call(islandMenu.querySelectorAll(".island-item"));
        var i = items.indexOf(document.activeElement);
        event.preventDefault();
        items[(event.key === "ArrowDown" ? i + 1 : i - 1 + items.length) % items.length].focus();
      } else if (event.key === "Tab") {
        setIsland(false);
      }
    }, true);
  }

  /* ---------- Resume: classic page or a side-scrolling game (/#resume/game) ---------- */
  var resumeWin = document.getElementById("window-resume");
  var modeBtn = document.getElementById("resume-mode");
  var gameHost = null;
  var pendingMode = "";
  var gameState = "idle"; /* idle | loading | ready | failed */

  function resumeGameActive() {
    return resumeWin.classList.contains("is-game") && resumeWin.classList.contains("is-open") &&
      !resumeWin.classList.contains("is-min") && frontWindow() === resumeWin;
  }

  function mountGame() {
    if (gameState !== "idle" || !gameSections.length) return;
    gameState = "loading";
    gameHost = document.createElement("div");
    gameHost.className = "rg-host";
    gameHost.innerHTML = '<p class="loading">Loading game…</p>';
    resumeBody.appendChild(gameHost);
    var script = document.createElement("script");
    script.src = "/v2/resume-game.js";
    script.onload = function () {
      try {
        gameHost.textContent = "";
        window.ResumeGame.mount(gameHost, {
          sections: gameSections,
          isActive: resumeGameActive,
          reducedMotion: function () { return motionQuery.matches; }
        });
        gameState = "ready";
        if (resumeWin.classList.contains("is-game")) window.ResumeGame.focus(gameHost);
      } catch (error) {
        gameHost.innerHTML = '<p class="loading">The game could not start. Use Classic.</p>';
        gameState = "failed";
      }
    };
    script.onerror = function () {
      gameHost.innerHTML = '<p class="loading">The game could not be loaded. Use Classic.</p>';
      gameState = "failed";
    };
    document.head.appendChild(script);
  }

  function setResumeMode(mode, updateHash) {
    var game = mode === "game";
    resumeWin.classList.toggle("is-game", game);
    if (modeBtn) {
      modeBtn.setAttribute("aria-pressed", game ? "true" : "false");
      modeBtn.setAttribute("aria-label", game ? "Back to the classic resume" : "Play the resume as a game");
      modeBtn.title = game ? "Back to classic" : "Play as game";
      modeBtn.querySelector(".mode-label").textContent = game ? "Classic" : "Game";
      modeBtn.querySelector("use").setAttribute("href", game ? "#i-doc" : "#i-game");
    }
    if (updateHash && window.history.replaceState && /^#resume(\/|$)/.test(window.location.hash)) {
      window.history.replaceState(null, "", window.location.pathname + window.location.search + (game ? "#resume/game" : "#resume"));
    }
    if (game) {
      mountGame();
      if (gameState === "ready") window.ResumeGame.focus(gameHost);
    } else {
      resumeBody.scrollTop = 0;
    }
  }

  if (modeBtn) {
    modeBtn.addEventListener("click", function () {
      setResumeMode(resumeWin.classList.contains("is-game") ? "classic" : "game", true);
      modeBtn.blur();
    });
  }

  function modeFromHash() {
    return /^#resume\/game$/.test(window.location.hash) ? "game" : "";
  }

  /* /#resume (or any app id) opens that window directly, so the link can be shared. */
  function appFromHash() {
    var id = window.location.hash.replace(/^#/, "").split("/")[0];
    return id && document.getElementById("window-" + id) ? id : "";
  }

  var startApp = appFromHash();
  if (modeFromHash()) pendingMode = "game";
  if (startApp) openApp(startApp);
  else if (isDesktop()) openApp("about");
  else syncChrome();

  window.addEventListener("hashchange", function () {
    var id = appFromHash();
    if (id) openApp(id);
    if (id === "resume") setResumeMode(modeFromHash() || "classic", false);
  });

  fetch(new URL("/resume.json", window.location.href).href)
    .then(function (response) {
      if (!response.ok) throw new Error("resume");
      return response.json();
    })
    .then(function (data) {
      document.getElementById("about-body").innerHTML = renderAbout(data);
      document.getElementById("resume-body").innerHTML = renderResume(data);
      setupResumeNav();
      if (pendingMode) setResumeMode(pendingMode, false);
      var about = document.getElementById("window-about");
      if (isDesktop() && about.classList.contains("is-open") && !about.classList.contains("is-max") && about.dataset.moved !== "1") {
        placeWindow(about);
      }
    })
    .catch(showLoadError);
})();
