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
    if (id === "homelab" && !homelabIsUnlocked()) return;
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
    /* Opening Miner pulls a fresh snapshot; the wallpaper widget polls on its own. */
    if (id === "miner") minerRefresh(true);
  }

  function labelFor(id) {
    var title = document.getElementById("title-" + id);
    return title ? title.textContent : id;
  }

  function closeApp(win) {
    var id = win.dataset.app;
    if (appFromHash() === id && window.history.replaceState) {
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
    /* A window marked data-no-zoom keeps its own size: its green light is disabled. */
    if (!isDesktop() || win.hasAttribute("data-no-zoom")) return;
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
      /* On a phone the Back button first leaves an open dashboard chart, then the app. */
      if (button.dataset.action === "close" && button.classList.contains("mobile-back") &&
          dashboardChartOpen && win.id === "window-dashboard") {
        closeDashboardChart();
        return;
      }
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

    /* Double-clicking empty titlebar space zooms or restores, as on macOS. */
    bar.addEventListener("dblclick", function (event) {
      if (event.target.closest("button, a, input, textarea, select")) return;
      toggleMax(win);
    });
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
          if (front.hasAttribute("data-no-zoom")) off = true;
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
      var brandTaps = 0;
      var brandTapTimer = 0;
      title.addEventListener("click", function (event) {
        /* Triple-click the brand mark to show or hide Homelab on this device. */
        if (menu.getAttribute("data-menu") === "brand") {
          brandTaps += 1;
          window.clearTimeout(brandTapTimer);
          brandTapTimer = window.setTimeout(function () { brandTaps = 0; }, 500);
          if (brandTaps >= 3 || event.detail >= 3) {
            brandTaps = 0;
            window.clearTimeout(brandTapTimer);
            closeMenus(false);
            homelabToggle();
            return;
          }
        }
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
      window.clearTimeout(button._copyTimer);
      button._copyTimer = window.setTimeout(function () {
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

  var dashboardChartOpen = false;

  function closeDashboardChart() {
    var frame = document.querySelector("#window-dashboard .app-frame");
    if (frame && frame.contentWindow) {
      frame.contentWindow.postMessage({ source: "dashboard-chart-back" }, window.location.origin);
    }
  }

  document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape") return;
    if (lightboxOpen()) {
      event.preventDefault();
      closeLightbox();
      return;
    }
    var win = frontWindow();
    if (!win) return;
    if (dashboardChartOpen && win.id === "window-dashboard") {
      event.preventDefault();
      closeDashboardChart();
      return;
    }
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


  /* ---------- QR Payment: channels come from payments.json (payments.js renders them) ---------- */
  var payRoot = document.getElementById("pay-root");

  /* #qr, #qr/kbank, #qr/kbank?amount=500: payments.js reads the channel and the amount. */
  function payFromHash() {
    var parsed = window.BoombibuPayments ? window.BoombibuPayments.parseHash(window.location.hash) : null;
    return parsed || { channel: "", amount: "" };
  }

  if (payRoot && window.BoombibuPayments) {
    window.BoombibuPayments.mount(payRoot, {
      base: new URL("./", document.baseURI).href,
      idPrefix: "pay-",
      channel: payFromHash().channel,
      amount: payFromHash().amount,
      onZoom: function (img, trigger) {
        openLightbox(qrTriggers().indexOf(img), trigger);
      },
      /* A new amount redraws the slips; an open lightbox follows so it never saves the old one. */
      onPaint: function () {
        if (lightboxOpen()) showLightbox(lightboxIndex);
      }
    });
  }

  /* QR Payment lightbox: enlarge a slip, step between the two, and save the image. */
  var lightbox = document.getElementById("qr-lightbox");
  var lightboxImg = document.getElementById("qr-lightbox-image");
  var lightboxSave = document.getElementById("qr-lightbox-save");
  function qrTriggers() {
    return payRoot && window.BoombibuPayments ? window.BoombibuPayments.images(payRoot) : [];
  }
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
    var triggers = qrTriggers();
    if (!triggers.length) return;
    lightboxIndex = (index + triggers.length) % triggers.length;
    var trigger = triggers[lightboxIndex];
    var src = trigger.getAttribute("src") || trigger.currentSrc;
    var name = trigger.getAttribute("data-channel") || "QR Payment";
    lightboxImg.src = src;
    lightboxImg.alt = trigger.alt || name;
    lightbox.setAttribute("aria-label", name);
    var panel = trigger.closest(".pay-panel");
    if (panel) window.BoombibuPayments.select(payRoot, panel.dataset.channel, false);
    lightboxSave.href = src;
    lightboxSave.setAttribute("download", trigger.getAttribute("data-filename") || filenameFromSrc(src));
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
      window.BoombibuPayments.save(url, name, "QR " + (lightbox.getAttribute("aria-label") || "Payment"));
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

  /* ---------- Digital Asset: addresses come from wallets.json (wallets.js renders them) ---------- */
  var assetWallets = document.getElementById("asset-wallets");
  if (assetWallets && window.BoombibuWallets) window.BoombibuWallets.mount(assetWallets, { base: new URL("./", document.baseURI).href, idPrefix: "asset-" });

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

  /* Same host as GEN_FLIGHTS_API_BASE in gen-flights/api-config.js.
     GET /v1/miner?period=1h|1d|1w|1m. Timestamps are epoch milliseconds.
     502 {"error":"upstream"} means the pool is unreachable.
     bestDiff, uptimeSec, odds30d, odds365d, period, and a per-period history
     may be absent until that API ships. Missing numbers render as an em dash.
     Best diff uses bestDiff, or bestShare when bestDiff is null.
     Block height is network.blockHeight; a missing network or height is an em dash.
     workerList [{name, type, online, hashrate, bestDiff}] may be absent too.
     Until it arrives, the Workers cell stays.
     GET /v1/solo-history is a separate call on the same host. A failed
     solo fetch hides that section and leaves the rest of the page alone. */
  var MINER_API_BASE = "https://boombibu-api.vercel.app";
  var MINER_API = MINER_API_BASE + "/v1/miner";
  var MINER_SOLO_API = MINER_API_BASE + "/v1/solo-history";
  var MINER_ADDR = "bc1qh4z460g6nsh630s9wyfh8zlweuykc5f97rtrr2";
  var MINER_POOL = "https://pool.bitronics.store/stats/";
  var MINER_UNITS = [
    { div: 1e18, suffix: "EH/s", short: "E", name: "exahashes" },
    { div: 1e15, suffix: "PH/s", short: "P", name: "petahashes" },
    { div: 1e12, suffix: "TH/s", short: "T", name: "terahashes" },
    { div: 1e9, suffix: "GH/s", short: "G", name: "gigahashes" },
    { div: 1e6, suffix: "MH/s", short: "M", name: "megahashes" },
    { div: 1e3, suffix: "KH/s", short: "K", name: "kilohashes" },
    { div: 1, suffix: "H/s", short: "", name: "hashes" }
  ];
  var MINER_STATUS_LABEL = { online: "Online", idle: "Idle", offline: "Offline" };
  var MINER_PERIODS = ["1h", "1d", "1w", "1m"];
  var MINER_PERIOD_KEY = "miner-period";
  var MINER_PERIOD_WORD = { "1h": "hour", "1d": "day", "1w": "week", "1m": "month" };
  var miner = {
    data: null,
    got: false,
    loading: true,
    failed: false,
    stale: false,
    shownAt: null,
    busy: false,
    seq: 0,
    period: minerReadPeriod(),
    shownPeriod: ""
  };
  var minerPoll = 0;
  var minerTick = 0;
  var minerChartKey = "";
  var minerRosterKey = "";

  function minerTrim(n) {
    var rounded = Math.round(n * 10) / 10;
    if (Math.abs(rounded - Math.round(rounded)) < 0.001) return String(Math.round(rounded));
    return rounded.toFixed(1);
  }

  function minerRate(value) {
    var n = Number(value);
    if (!isFinite(n)) return null;
    var abs = Math.abs(n);
    var unit = MINER_UNITS[MINER_UNITS.length - 1];
    var i;
    for (i = 0; i < MINER_UNITS.length; i++) {
      if (abs >= MINER_UNITS[i].div) {
        unit = MINER_UNITS[i];
        break;
      }
    }
    var scaled = n / unit.div;
    var compactNum = (unit.div === 1 || Math.abs(scaled) >= 100) ? String(Math.round(scaled)) : minerTrim(scaled);
    return {
      text: minerTrim(scaled) + " " + unit.suffix,
      compact: compactNum + unit.short,
      words: compactNum + " " + unit.name + " per second"
    };
  }

  function minerTime(value) {
    if (value == null || value === "") return null;
    if (typeof value === "number" || (typeof value === "string" && /^[+-]?[0-9.]+$/.test(String(value).trim()))) {
      var n = Number(value);
      if (!isFinite(n)) return null;
      if (Math.abs(n) < 1e11) n *= 1000;
      var fromNumber = new Date(n);
      return isNaN(fromNumber.getTime()) ? null : fromNumber;
    }
    var parsed = new Date(value);
    return isNaN(parsed.getTime()) ? null : parsed;
  }

  function minerAgo(date) {
    if (!date) return "\u2014";
    var sec = Math.round((Date.now() - date.getTime()) / 1000);
    if (sec < 0) sec = 0;
    if (sec < 60) return sec + "s ago";
    var min = Math.floor(sec / 60);
    if (min < 60) return min + "m ago";
    var hr = Math.floor(min / 60);
    if (hr < 48) return hr + "h ago";
    return Math.floor(hr / 24) + "d ago";
  }

  function minerClock(date) {
    if (!date) return "";
    var h = date.getHours();
    var m = date.getMinutes();
    return (h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m;
  }

  function minerStatus(date) {
    if (!date) return "offline";
    var age = Date.now() - date.getTime();
    if (age < 0) age = 0;
    if (age < 10 * 60 * 1000) return "online";
    if (age < 60 * 60 * 1000) return "idle";
    return "offline";
  }

  function minerHistory(list) {
    if (!Array.isArray(list)) return [];
    var out = [];
    var anyTime = false;
    list.forEach(function (pt, index) {
      if (!pt || typeof pt !== "object") return;
      var h = Number(pt.h);
      if (!isFinite(h)) return;
      var t = minerTime(pt.t);
      if (t) anyTime = true;
      out.push({ h: h, ordered: t ? t.getTime() : null, index: index });
    });
    if (anyTime) {
      out.sort(function (a, b) {
        var at = a.ordered == null ? a.index : a.ordered;
        var bt = b.ordered == null ? b.index : b.ordered;
        return at - bt;
      });
    }
    return out;
  }

  function minerWorkerLabel(worker) {
    var fallback = "CYD \u00b7 NerdMinerV2";
    if (!worker || typeof worker !== "object") return fallback;
    var name = worker.name == null ? "" : String(worker.name).trim();
    var type = worker.type == null ? "" : String(worker.type).trim();
    if (!name && !type) return fallback;
    if (name && type) return name + " \u00b7 " + type;
    return name || type;
  }

  function minerCount(workers) {
    if (Array.isArray(workers)) return workers.length;
    if (workers == null || workers === "") return null;
    var n = Number(workers);
    return isFinite(n) ? n : null;
  }

  function minerClean(value) {
    if (value == null) return "";
    return String(value).trim();
  }

  /* null when workerList has not shipped. An empty array is a real roster. */
  function minerRoster(list) {
    var rows = [];
    var i;
    var item;
    var hashrate;
    if (!Array.isArray(list)) return null;
    for (i = 0; i < list.length; i++) {
      item = list[i];
      if (!item || typeof item !== "object") continue;
      hashrate = item.hashrate == null || item.hashrate === "" ? null : Number(item.hashrate);
      if (hashrate != null && !isFinite(hashrate)) hashrate = null;
      rows.push({
        name: minerClean(item.name) || "\u2014",
        type: minerClean(item.type),
        online: item.online === true,
        hashrate: hashrate,
        bestDiff: item.bestDiff,
        index: i
      });
    }
    rows.sort(function (a, b) {
      var ah;
      var bh;
      if (a.online !== b.online) return a.online ? -1 : 1;
      ah = a.hashrate == null ? -Infinity : a.hashrate;
      bh = b.hashrate == null ? -Infinity : b.hashrate;
      if (ah !== bh) return bh - ah;
      return a.index - b.index;
    });
    return rows;
  }

  function minerWorkerRateText(row) {
    var rate;
    if (!row.online) return "\u2014";
    rate = minerRate(row.hashrate);
    return rate ? rate.text : "\u2014";
  }

  function minerWorkerBestText(row) {
    var best;
    if (!row.online) return "\u2014";
    best = minerBest(row.bestDiff);
    if (!best || best === "\u2014") return "\u2014";
    return "best " + best;
  }

  function minerWorkerPhrase(count) {
    var shown = (Math.abs(count - Math.round(count)) < 0.001) ? String(Math.round(count)) : minerTrim(count);
    return shown + " worker" + (count === 1 ? "" : "s");
  }

  /* "2 workers" when every listed worker is online. "2/3 online" when any are not. */
  function minerWidgetWorkers(data) {
    var rows = minerRoster(data && data.workerList);
    var total;
    var online;
    var i;
    if (rows) {
      total = rows.length;
      online = 0;
      for (i = 0; i < total; i++) if (rows[i].online) online += 1;
      if (total > 0 && online < total) return online + "/" + total + " online";
      return minerWorkerPhrase(total);
    }
    total = minerCount(data && data.workers);
    if (total == null) return "";
    return minerWorkerPhrase(total);
  }

  function minerRenderRoster(rows) {
    var host = document.getElementById("miner-roster-list");
    var key = rows.map(function (row) {
      return row.index + "\t" + row.name + "\t" + row.type + "\t" + (row.online ? "1" : "0") + "\t" +
        minerWorkerRateText(row) + "\t" + minerWorkerBestText(row);
    }).join("\n");
    var frag;
    var i;
    var row;
    var li;
    var dot;
    var id;
    var name;
    var type;
    var figs;
    var rate;
    var best;
    minerSetText("miner-roster-k", "Workers (" + rows.length + ")");
    if (!host || key === minerRosterKey) return;
    minerRosterKey = key;
    while (host.firstChild) host.removeChild(host.firstChild);
    frag = document.createDocumentFragment();
    for (i = 0; i < rows.length; i++) {
      row = rows[i];
      li = document.createElement("li");
      li.className = "miner-roster-row" + (row.online ? "" : " is-offline");
      dot = document.createElement("span");
      dot.className = "miner-dot";
      dot.setAttribute("data-status", row.online ? "online" : "offline");
      dot.setAttribute("aria-hidden", "true");
      id = document.createElement("span");
      id.className = "miner-roster-id";
      name = document.createElement("span");
      name.className = "miner-roster-name";
      name.textContent = row.name;
      id.appendChild(name);
      if (row.type) {
        type = document.createElement("span");
        type.className = "miner-roster-type";
        type.textContent = row.type;
        id.appendChild(type);
      }
      figs = document.createElement("span");
      figs.className = "miner-roster-figs";
      rate = document.createElement("span");
      rate.className = "miner-roster-rate";
      rate.textContent = minerWorkerRateText(row);
      best = document.createElement("span");
      best.className = "miner-roster-best";
      best.textContent = minerWorkerBestText(row);
      figs.appendChild(rate);
      figs.appendChild(best);
      li.appendChild(dot);
      li.appendChild(id);
      li.appendChild(figs);
      frag.appendChild(li);
    }
    host.appendChild(frag);
  }

  function minerSafeAddr(addr) {
    if (typeof addr === "string" && /^[A-Za-z0-9]+$/.test(addr)) return addr;
    return MINER_ADDR;
  }

  function minerShortAddr(addr) {
    if (!addr) return "\u2014";
    if (addr.length <= 18) return addr;
    return addr.slice(0, 8) + "\u2026" + addr.slice(-6);
  }

  /* 0–1 is a probability; anything larger is already a percent. Tiny values stay "<0.01%". */
  function minerOdds(value) {
    if (value == null || value === "") return "\u2014";
    var n = Number(value);
    if (!isFinite(n)) return "\u2014";
    if (n < 0) n = 0;
    var pct = n <= 1 ? n * 100 : n;
    var hundredths;
    var tenths;
    if (pct > 0 && pct < 0.01) return "<0.01%";
    if (pct === 0) return "0%";
    if (pct < 1) {
      hundredths = (Math.round(pct * 100) / 100).toFixed(2).replace(/0$/, "");
      if (hundredths.charAt(hundredths.length - 1) === ".") hundredths = hundredths.slice(0, -1);
      return hundredths + "%";
    }
    if (pct < 100) {
      tenths = Math.round(pct * 10) / 10;
      if (Math.abs(tenths - Math.round(tenths)) < 0.001) return String(Math.round(tenths)) + "%";
      return tenths.toFixed(1) + "%";
    }
    return String(Math.round(pct)) + "%";
  }

  function minerOddsLine(data) {
    data = data || {};
    return minerOdds(data.odds24h) + " / 24 h \u00b7 " +
      minerOdds(data.odds30d) + " / mo \u00b7 " +
      minerOdds(data.odds365d) + " / yr";
  }

  function minerBest(value) {
    var raw;
    var n;
    var abs;
    var digits;
    var rate;
    if (value == null || value === "") return "\u2014";
    raw = typeof value === "string" ? value.trim() : value;
    if (typeof raw !== "number" && (typeof raw !== "string" || !/^[+-]?(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+)(?:e[+-]?[0-9]+)?$/i.test(raw))) {
      return String(value);
    }
    n = Number(raw);
    if (!isFinite(n)) return "\u2014";
    abs = Math.abs(n);
    if (abs === 0) return "0";
    /* Difficulties below 1000 stay decimal (0.2657). Larger ones use K/M/G. */
    if (abs >= 1000) {
      rate = minerRate(n);
      return rate ? rate.compact : "\u2014";
    }
    if (abs >= 10) return minerTrim(n);
    if (abs >= 1) return String(Math.round(n * 100) / 100);
    digits = Math.max(2, Math.min(6, 3 - Math.floor(Math.log(abs) / Math.LN10)));
    return n.toFixed(digits).replace(/0+$/, "").replace(/\.$/, "");
  }

  /* 979167 → "979,167". A missing network or blockHeight stays an em dash. */
  function minerBlockHeight(network) {
    var n;
    var whole;
    if (!network || typeof network !== "object") return "\u2014";
    if (network.blockHeight == null || network.blockHeight === "") return "\u2014";
    n = Number(network.blockHeight);
    if (!isFinite(n)) return "\u2014";
    whole = String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return n < 0 ? "-" + whole : whole;
  }

  /* 33000s → "9h 10m". 187200s → "2d 4h". A missing value stays an em dash. */
  function minerUptime(value) {
    var sec;
    var days;
    var hours;
    var mins;
    if (value == null || value === "") return "\u2014";
    sec = Number(value);
    if (!isFinite(sec) || sec < 0) return "\u2014";
    sec = Math.floor(sec);
    days = Math.floor(sec / 86400);
    hours = Math.floor((sec % 86400) / 3600);
    mins = Math.floor((sec % 3600) / 60);
    if (days > 0) return hours > 0 ? days + "d " + hours + "h" : days + "d";
    if (hours > 0) return mins > 0 ? hours + "h " + mins + "m" : hours + "h";
    if (mins > 0) return mins + "m";
    return sec + "s";
  }

  function minerKnownPeriod(value) {
    return MINER_PERIODS.indexOf(value) >= 0 ? value : "";
  }

  function minerReadPeriod() {
    var saved = "";
    try { saved = localStorage.getItem(MINER_PERIOD_KEY) || ""; } catch (err) { saved = ""; }
    return minerKnownPeriod(saved) || "1h";
  }

  function minerWritePeriod(period) {
    try { localStorage.setItem(MINER_PERIOD_KEY, period); } catch (err) { /* storage may be blocked */ }
  }

  function minerSpan(points) {
    var first = null;
    var last = null;
    var i;
    for (i = 0; i < points.length; i++) {
      if (points[i].ordered == null) continue;
      if (first == null) first = points[i].ordered;
      last = points[i].ordered;
    }
    if (first == null || last == null || last < first) return 0;
    return last - first;
  }

  /* Trust period on the payload. Until that field ships, label a full series by its span
     so an ignored ?period does not stamp "Dec 7" across a one-hour line. */
  function minerAxisPeriod(requested, reported, points) {
    var span;
    if (minerKnownPeriod(reported)) return reported;
    if (!points || points.length < 3) return requested;
    span = minerSpan(points);
    if (!span) return requested;
    if (span <= 3 * 3600000) return "1h";
    if (span <= 2 * 86400000) return "1d";
    if (span <= 12 * 86400000) return "1w";
    return "1m";
  }

  function minerAxisText(date, period) {
    var day;
    var hour;
    if (period === "1m") return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    if (period === "1w") {
      day = date.toLocaleDateString("en-US", { weekday: "short" });
      hour = date.getHours();
      return day + " " + (hour < 10 ? "0" : "") + hour;
    }
    return minerClock(date);
  }

  function minerAxisFrac(index, n) {
    var w = 320;
    var pad = 3;
    if (n <= 1) return (w - pad) / w;
    return (pad + (index / (n - 1)) * (w - pad * 2)) / w;
  }

  function minerAxisLabels(points, period) {
    var timed = [];
    var want;
    var picks = [];
    var used = {};
    var i;
    var idx;
    var labels = [];
    var text;
    if (!points || !points.length) return labels;
    for (i = 0; i < points.length; i++) {
      if (points[i].ordered != null) timed.push({ i: i, t: points[i].ordered });
    }
    if (!timed.length) return labels;
    want = Math.min(4, timed.length);
    for (i = 0; i < want; i++) {
      idx = want === 1 ? 0 : Math.round(i * (timed.length - 1) / (want - 1));
      if (used[idx]) continue;
      used[idx] = true;
      picks.push(timed[idx]);
    }
    for (i = 0; i < picks.length; i++) {
      text = minerAxisText(new Date(picks[i].t), period);
      if (labels.length && labels[labels.length - 1].text === text) {
        labels[labels.length - 1] = { text: text, frac: minerAxisFrac(picks[i].i, points.length) };
        continue;
      }
      labels.push({ text: text, frac: minerAxisFrac(picks[i].i, points.length) });
    }
    return labels;
  }

  function minerAxisShift(frac, index, count) {
    if (count === 1) {
      if (frac > 0.75) return "translateX(-100%)";
      if (frac < 0.25) return "translateX(0)";
      return "translateX(-50%)";
    }
    if (index === 0) return "translateX(0)";
    if (index === count - 1) return "translateX(-100%)";
    return "translateX(-50%)";
  }

  function minerDrawAxis(points, period) {
    var host = document.getElementById("miner-chart-x");
    var labels;
    var i;
    var span;
    if (!host) return;
    while (host.firstChild) host.removeChild(host.firstChild);
    labels = minerAxisLabels(points, period);
    for (i = 0; i < labels.length; i++) {
      span = document.createElement("span");
      span.textContent = labels[i].text;
      span.style.left = (labels[i].frac * 100) + "%";
      span.style.transform = minerAxisShift(labels[i].frac, i, labels.length);
      host.appendChild(span);
    }
  }

  function minerPayloadStale(data) {
    var t = minerTime(data && data.updatedAt);
    if (!t) return false;
    return Date.now() - t.getTime() > 3 * 60 * 1000;
  }

  function minerSummary(points, period) {
    var peak = 0;
    var i;
    var last;
    var top;
    var word = MINER_PERIOD_WORD[period] || "period";
    var line;
    if (!points.length) return "No hashrate history for the last " + word + ". Collecting data.";
    for (i = 0; i < points.length; i++) if (points[i].h > peak) peak = points[i].h;
    last = minerRate(points[points.length - 1].h);
    top = minerRate(peak);
    line = "Hashrate over the last " + word + ", " + points.length + " samples. Latest " +
      (last ? last.words : "unknown") + ", peak " + (top ? top.words : "unknown") + ".";
    if (points.length < 3) line += " Collecting data.";
    return line;
  }

  function minerSetText(id, text) {
    var el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  function minerShown(id, on) {
    var el = document.getElementById(id);
    if (el) el.hidden = !on;
  }

  function minerApplyStatus(status) {
    var dots = document.querySelectorAll("[data-miner-dot]");
    var i;
    var pill = document.getElementById("miner-pill");
    for (i = 0; i < dots.length; i++) dots[i].setAttribute("data-status", status);
    if (pill) pill.setAttribute("data-status", status);
    minerSetText("miner-pill-text", MINER_STATUS_LABEL[status] || "Offline");
  }

  function minerApplyAria(label) {
    var nodes = document.querySelectorAll("[data-miner-launcher]");
    var i;
    for (i = 0; i < nodes.length; i++) nodes[i].setAttribute("aria-label", label);
  }

  function minerApplyBadge(compact, status) {
    var badges = document.querySelectorAll("[data-miner-badge]");
    var i;
    for (i = 0; i < badges.length; i++) {
      badges[i].hidden = !compact;
      var num = badges[i].querySelector("[data-miner-badge-num]");
      if (num) num.textContent = compact || "";
      var dot = badges[i].querySelector("[data-miner-dot]");
      if (dot) dot.setAttribute("data-status", status || "offline");
    }
  }

  /* Monotone cubic in x, the same curve as d3 curveMonotoneX (Fritsch–Carlson / Steffen).
     Points are already in pixel space. The series itself is not smoothed or averaged. */
  function minerMonotonePath(points) {
    var n;
    var i;
    var x;
    var y;
    var x0;
    var y0;
    var x1;
    var y1;
    var t0;
    var t1;
    var state;
    var d;
    function num(v) {
      return (+v).toFixed(1);
    }
    function sign(v) {
      return v < 0 ? -1 : 1;
    }
    function slope3(ax0, ay0, ax1, ay1, ax2, ay2) {
      var h0 = ax1 - ax0;
      var h1 = ax2 - ax1;
      var s0 = (ay1 - ay0) / (h0 || (h1 < 0 && -0));
      var s1 = (ay2 - ay1) / (h1 || (h0 < 0 && -0));
      var p = (s0 * h1 + s1 * h0) / (h0 + h1);
      return (sign(s0) + sign(s1)) * Math.min(Math.abs(s0), Math.abs(s1), 0.5 * Math.abs(p)) || 0;
    }
    function slope2(ax0, ay0, ax1, ay1, t) {
      var h = ax1 - ax0;
      return h ? (3 * (ay1 - ay0) / h - t) / 2 : t;
    }
    function bezier(ax0, ay0, ax1, ay1, ta, tb) {
      var dx = (ax1 - ax0) / 3;
      return "C" + num(ax0 + dx) + " " + num(ay0 + dx * ta) +
        " " + num(ax1 - dx) + " " + num(ay1 - dx * tb) +
        " " + num(ax1) + " " + num(ay1);
    }
    if (!points || !points.length) return "";
    n = points.length;
    d = "";
    state = 0;
    t0 = NaN;
    x0 = NaN;
    y0 = NaN;
    x1 = NaN;
    y1 = NaN;
    for (i = 0; i < n; i++) {
      x = +points[i][0];
      y = +points[i][1];
      if (x === x1 && y === y1) continue;
      t1 = NaN;
      if (state === 0) {
        state = 1;
        d += "M" + num(x) + " " + num(y);
      } else if (state === 1) {
        state = 2;
      } else if (state === 2) {
        state = 3;
        t1 = slope3(x0, y0, x1, y1, x, y);
        d += bezier(x0, y0, x1, y1, slope2(x0, y0, x1, y1, t1), t1);
      } else {
        t1 = slope3(x0, y0, x1, y1, x, y);
        d += bezier(x0, y0, x1, y1, t0, t1);
      }
      x0 = x1;
      y0 = y1;
      x1 = x;
      y1 = y;
      t0 = t1;
    }
    if (state === 2) d += "L" + num(x1) + " " + num(y1);
    else if (state === 3) d += bezier(x0, y0, x1, y1, t0, slope2(x0, y0, x1, y1, t0));
    return d;
  }

  function minerDrawSeries(svg, points, mode) {
    var spark = mode === "spark";
    var w = spark ? 72 : 320;
    var h = spark ? 28 : 96;
    var ns = "http://www.w3.org/2000/svg";
    var peak = 0;
    var i;
    var pad = 3;
    var yMax;
    var coords = [];
    var n;
    var d;
    var base;
    var area;
    var gradId;
    var defs;
    var grad;
    var stroke = spark ? "#ffffff" : "#C4784A";
    var fillColor = spark ? "#ffffff" : "#C4784A";
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    svg.setAttribute("viewBox", "0 0 " + w + " " + h);
    svg.setAttribute("preserveAspectRatio", spark ? "xMidYMid meet" : "none");
    function el(name, attrs, parent) {
      var node = document.createElementNS(ns, name);
      var key;
      for (key in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, key)) node.setAttribute(key, attrs[key]);
      }
      (parent || svg).appendChild(node);
      return node;
    }
    n = points.length;
    if (!n) return;
    for (i = 0; i < n; i++) if (points[i].h > peak) peak = points[i].h;
    yMax = peak > 0 ? peak : 1;
    for (i = 0; i < n; i++) {
      coords.push([
        n === 1 ? w / 2 : pad + (i / (n - 1)) * (w - pad * 2),
        pad + (1 - points[i].h / yMax) * (h - pad * 2)
      ]);
    }
    if (n === 1) coords = [[pad, coords[0][1]], [w - pad, coords[0][1]]];
    d = minerMonotonePath(coords);
    base = h - pad;
    area = d + "L" + coords[coords.length - 1][0].toFixed(1) + " " + base.toFixed(1) +
      "L" + coords[0][0].toFixed(1) + " " + base.toFixed(1) + "Z";
    gradId = (svg.id || (spark ? "spark" : "chart")) + "-fill";
    defs = el("defs");
    grad = el("linearGradient", {
      id: gradId,
      x1: "0",
      y1: "0",
      x2: "0",
      y2: "1"
    }, defs);
    el("stop", { offset: "0", "stop-color": fillColor, "stop-opacity": spark ? "0.22" : "0.28" }, grad);
    el("stop", { offset: "1", "stop-color": fillColor, "stop-opacity": "0" }, grad);
    el("path", { d: area, fill: "url(#" + gradId + ")" });
    el("path", {
      d: d,
      fill: "none",
      stroke: stroke,
      "stroke-width": spark ? "1.7" : "2",
      "stroke-linejoin": "round",
      "stroke-linecap": "round",
      "vector-effect": "non-scaling-stroke"
    });
    el("path", {
      d: "M" + coords[coords.length - 1][0].toFixed(1) + " " + coords[coords.length - 1][1].toFixed(1) + "h0",
      fill: "none",
      stroke: stroke,
      "stroke-width": spark ? "4.5" : "7",
      "stroke-linecap": "round",
      "vector-effect": "non-scaling-stroke"
    });
    if (!spark) {
      el("path", {
        d: "M" + coords[coords.length - 1][0].toFixed(1) + " " + coords[coords.length - 1][1].toFixed(1) + "h0",
        fill: "none",
        stroke: "#fff",
        "stroke-width": "3",
        "stroke-linecap": "round",
        "vector-effect": "non-scaling-stroke"
      });
    }
  }

  function minerDrawCharts(points) {
    var reported = miner.data && miner.data.period;
    var axisPeriod = minerAxisPeriod(miner.period, reported, points);
    var key = axisPeriod + "|" + points.map(function (p) {
      return (p.ordered == null ? "" : p.ordered) + ":" + p.h;
    }).join(",");
    var chart = document.getElementById("miner-chart");
    var spark = document.getElementById("miner-spark");
    var peak = 0;
    var i;
    var top;
    if (key === minerChartKey) return;
    minerChartKey = key;
    if (chart) minerDrawSeries(chart, points, "chart");
    if (spark) minerDrawSeries(spark, points, "spark");
    minerDrawAxis(points, axisPeriod);
    for (i = 0; i < points.length; i++) if (points[i].h > peak) peak = points[i].h;
    top = peak > 0 ? minerRate(peak) : null;
    minerSetText("miner-chart-max", top ? top.compact : "0");
  }

  function minerPaint(drawChart) {
    var loading = miner.loading && !miner.got;
    var error = miner.failed && !miner.got;
    var show = miner.got && !loading;
    var view;
    var updated;
    var m5;
    var h1;
    var ago;
    var count;
    var addr;
    var addrEl;
    var copy;
    var href;
    var pool;
    var pop;
    var clock;
    var rows;
    var metrics;
    var workersCell;
    var workerLine;
    if (miner.got && !miner.stale && minerPayloadStale(miner.data)) miner.stale = true;
    minerShown("miner-loading", loading);
    minerShown("miner-error", error);
    minerShown("miner-data", show);
    minerShown("miner-pill", show);
    if (!show) {
      updated = document.getElementById("miner-updated");
      if (updated) {
        updated.textContent = "";
        updated.classList.remove("is-stale");
      }
      minerApplyBadge("", "offline");
      minerApplyStatus("offline");
      minerShown("miner-widget-workers", false);
      if (loading) {
        minerSetText("miner-widget-rate", "\u2014");
        minerSetText("miner-widget-sub", "Loading\u2026");
        minerSetText("miner-widget-state", "\u2026");
        minerApplyAria("Lotto Miner, loading");
      } else {
        minerSetText("miner-widget-rate", "\u2014");
        minerSetText("miner-widget-sub", "Can't reach pool");
        minerSetText("miner-widget-state", "No data");
        minerApplyAria("Lotto Miner, can't reach pool");
      }
      if (drawChart !== false) minerDrawCharts([]);
      return;
    }
    view = {
      data: miner.data || {},
      last: minerTime((miner.data || {}).lastShare),
      points: minerHistory((miner.data || {}).history)
    };
    view.status = minerStatus(view.last);
    view.hr = view.data.hashrate || {};
    view.m1 = minerRate(view.hr.m1);
    m5 = minerRate(view.hr.m5);
    h1 = minerRate(view.hr.h1);
    ago = minerAgo(view.last);
    count = minerCount(view.data.workers);
    minerSetText("miner-m1", view.m1 ? view.m1.text : "\u2014");
    minerSetText("miner-m5", "5 min " + (m5 ? m5.text : "\u2014"));
    minerSetText("miner-h1", "1 h " + (h1 ? h1.text : "\u2014"));
    minerSetText("miner-last", ago);
    minerSetText("miner-diff", minerBest(view.data.bestDiff == null ? view.data.bestShare : view.data.bestDiff));
    minerSetText("miner-height", minerBlockHeight(view.data.network));
    minerSetText("miner-uptime", minerUptime(view.data.uptimeSec));
    minerSetText("miner-workers", count == null ? "\u2014" : String(count));
    minerSetText("miner-worker", minerWorkerLabel(view.data.worker));
    rows = minerRoster(view.data.workerList);
    metrics = document.querySelector("#miner-data .miner-metrics");
    workersCell = document.querySelector("#miner-data .miner-stat-workers");
    if (metrics) metrics.classList.toggle("has-roster", !!rows);
    if (workersCell) workersCell.hidden = !!rows;
    if (rows) minerRenderRoster(rows);
    else minerRosterKey = "";
    minerShown("miner-roster", !!rows);
    minerSetText("miner-odds", minerOddsLine(view.data));
    minerSoloRender();
    minerSetText("miner-chart-summary", minerSummary(view.points, minerAxisPeriod(miner.period, view.data.period, view.points)));
    minerShown("miner-chart-note", view.points.length < 3);
    addr = minerSafeAddr(view.data.address);
    addrEl = document.getElementById("miner-address");
    if (addrEl) {
      addrEl.textContent = minerShortAddr(addr);
      addrEl.title = addr;
    }
    copy = document.getElementById("miner-copy");
    if (copy) copy.setAttribute("data-copy", addr);
    href = MINER_POOL + addr;
    pool = document.getElementById("miner-pool");
    if (pool) pool.href = href;
    pop = document.getElementById("miner-popout");
    if (pop) pop.href = href;
    updated = document.getElementById("miner-updated");
    if (updated) {
      clock = minerClock(miner.shownAt);
      updated.textContent = clock ? ("Updated " + clock + (miner.stale ? " \u00b7 stale" : "")) : (miner.stale ? "Stale" : "");
      updated.classList.toggle("is-stale", !!miner.stale);
    }
    minerApplyStatus(view.status);
    minerApplyBadge(view.m1 ? view.m1.compact : "", view.status);
    minerSetText("miner-widget-rate", view.m1 ? view.m1.text : "\u2014");
    workerLine = minerWidgetWorkers(view.data);
    minerSetText("miner-widget-workers", workerLine);
    minerShown("miner-widget-workers", !!workerLine);
    minerSetText("miner-widget-sub", "Last share " + ago);
    minerSetText("miner-widget-state", MINER_STATUS_LABEL[view.status]);
    minerApplyAria("Lotto Miner, " + view.status + (view.m1 ? ", " + view.m1.words : "") + (workerLine ? ", " + workerLine : ""));
    if (drawChart !== false) minerDrawCharts(view.points);
    /* The window is only as tall as its content, so center it once the figures arrive. */
    var minerWin = document.getElementById("window-miner");
    if (minerWin && minerWin.classList.contains("is-open") && !minerWin.classList.contains("is-max") && minerWin.dataset.moved !== "1" && minerWin.dataset.minerFit !== "1") {
      minerWin.dataset.minerFit = "1";
      if (isDesktop()) placeWindow(minerWin);
    }
  }

  function minerEndpoint() {
    return MINER_API + "?period=" + encodeURIComponent(miner.period);
  }

  function minerSyncTabs() {
    var buttons = document.querySelectorAll("#miner-periods [data-period]");
    var i;
    var on;
    for (i = 0; i < buttons.length; i++) {
      on = buttons[i].getAttribute("data-period") === miner.period;
      buttons[i].setAttribute("aria-selected", on ? "true" : "false");
      buttons[i].tabIndex = on ? 0 : -1;
    }
  }

  function minerSelectPeriod(next) {
    if (!minerKnownPeriod(next) || next === miner.period) return;
    miner.period = next;
    minerWritePeriod(next);
    minerSyncTabs();
    minerRefresh(true);
  }

  function minerRefresh(force) {
    var seq;
    var period;
    if (!miner) return;
    if (document.hidden && !force) return;
    if (miner.busy && !force) return;
    miner.busy = true;
    seq = ++miner.seq;
    period = miner.period;
    if (!miner.got) {
      miner.loading = true;
      miner.failed = false;
      minerPaint(true);
    }
    fetch(minerEndpoint(), { cache: "no-store", headers: { Accept: "application/json" } })
      .then(function (res) {
        if (!res.ok) throw new Error("miner");
        return res.json();
      })
      .then(function (data) {
        if (seq !== miner.seq) return;
        miner.data = data && typeof data === "object" ? data : {};
        miner.got = true;
        miner.failed = false;
        miner.loading = false;
        miner.stale = minerPayloadStale(miner.data);
        miner.shownAt = minerTime(miner.data.updatedAt) || new Date();
        miner.shownPeriod = period;
        minerPaint(true);
      })
      .catch(function () {
        if (seq !== miner.seq) return;
        miner.loading = false;
        /* A period refetch that fails keeps the last good snapshot. Snap the
           tab back so it does not claim a range the chart does not have. */
        if (miner.got) {
          miner.stale = true;
          if (miner.shownPeriod && period !== miner.shownPeriod) {
            miner.period = miner.shownPeriod;
            minerWritePeriod(miner.period);
            minerSyncTabs();
          }
        } else {
          miner.failed = true;
        }
        minerPaint(true);
      })
      .then(function () {
        if (seq === miner.seq) miner.busy = false;
      });
  }

  function minerArm() {
    if (minerPoll) window.clearInterval(minerPoll);
    if (minerTick) window.clearInterval(minerTick);
    minerPoll = 0;
    minerTick = 0;
    if (document.hidden) return;
    minerPoll = window.setInterval(function () { minerRefresh(false); }, 30000);
    minerTick = window.setInterval(function () { if (!document.hidden) minerPaint(false); }, 1000);
  }

  var MINER_SOLO_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var minerSolo = { data: null, key: "" };

  function minerSoloNum(value) {
    var n = Number(value);
    return isFinite(n) ? n : null;
  }

  function minerSoloHeight(value) {
    var n = minerSoloNum(value);
    if (n == null || n < 0) return "";
    return String(Math.round(n));
  }

  function minerSoloYears(data) {
    var rows = Array.isArray(data.byYear) && data.byYear.length ? data.byYear : data.blocks;
    var years = [];
    var i;
    var year;
    if (!Array.isArray(rows)) return "";
    for (i = 0; i < rows.length; i++) {
      year = minerSoloNum(rows[i] && rows[i].year);
      if (year != null) years.push(year);
    }
    if (!years.length) return "";
    var min = Math.min.apply(null, years);
    var max = Math.max.apply(null, years);
    return min === max ? String(min) : min + "\u2060\u2013\u2060" + max;
  }

  function minerSoloWhen(block) {
    var date = minerTime(block && block.timestamp);
    var year = minerSoloNum(block && block.year);
    if (date) {
      return {
        date: date.getDate() + " " + MINER_SOLO_MONTHS[date.getMonth()] + " " + date.getFullYear(),
        ago: minerAgo(date)
      };
    }
    if (year != null) return { date: String(Math.round(year)), ago: "" };
    return { date: "\u2014", ago: "" };
  }

  function minerSoloTop(data) {
    var rows = data.byPool;
    var best = null;
    var i;
    var count;
    if (!Array.isArray(rows)) return null;
    for (i = 0; i < rows.length; i++) {
      count = minerSoloNum(rows[i] && rows[i].count);
      if (count == null) continue;
      if (!best || count > best.count) best = { pool: minerClean(rows[i].pool) || "\u2014", count: count };
    }
    return best;
  }

  function minerSoloBlocks(data) {
    var rows = data.blocks;
    var out = [];
    var i;
    var height;
    var when;
    if (!Array.isArray(rows)) return out;
    for (i = 0; i < rows.length && out.length < 6; i++) {
      height = minerSoloHeight(rows[i] && rows[i].height);
      if (!height) continue;
      when = minerSoloWhen(rows[i]);
      out.push({
        height: height,
        pool: minerClean(rows[i].pool) || "\u2014",
        date: when.date,
        ago: when.ago
      });
    }
    return out;
  }

  function minerSoloFit() {
    var minerWin = document.getElementById("window-miner");
    if (!isDesktop() || !minerWin || !minerWin.classList.contains("is-open")) return;
    if (minerWin.classList.contains("is-max") || minerWin.dataset.moved === "1") return;
    placeWindow(minerWin);
  }

  function minerSoloRender() {
    var host = document.getElementById("miner-solo");
    var data = minerSolo.data;
    var list = document.getElementById("miner-solo-list");
    var total;
    var years;
    var latest;
    var latestHeight;
    var when;
    var top;
    var share;
    var poolEl;
    var blocks;
    var key;
    var frag;
    var i;
    var block;
    var li;
    var link;
    var id;
    var name;
    var type;
    var figs;
    var date;
    var ago;
    var reveal;
    if (!host || !data) return;
    total = minerSoloNum(data.total);
    if (total == null && Array.isArray(data.blocks)) total = data.blocks.length;
    years = minerSoloYears(data);
    latest = data.latest && typeof data.latest === "object" ? data.latest : null;
    if (!latest && Array.isArray(data.blocks)) latest = data.blocks[0];
    latestHeight = minerSoloHeight(latest && latest.height);
    if (latest && minerSoloNum(latest.year) == null && latestHeight && Array.isArray(data.blocks)) {
      for (i = 0; i < data.blocks.length; i++) {
        if (minerSoloHeight(data.blocks[i] && data.blocks[i].height) !== latestHeight) continue;
        if (minerSoloNum(data.blocks[i].year) == null) break;
        latest = { height: latest.height, pool: latest.pool, timestamp: latest.timestamp, year: data.blocks[i].year };
        break;
      }
    }
    when = latest ? minerSoloWhen(latest) : { date: "\u2014", ago: "" };
    top = minerSoloTop(data);
    blocks = minerSoloBlocks(data);
    if (total == null && !blocks.length) {
      host.hidden = true;
      return;
    }
    minerSetText("miner-solo-total", total == null ? "\u2014" : String(Math.round(total)));
    minerSetText("miner-solo-range", years ? "solo blocks \u00b7 " + years : "solo blocks");
    minerSetText("miner-solo-latest", latestHeight ? "#" + latestHeight : "\u2014");
    minerSetText("miner-solo-ago", when.ago || when.date || "\u2014");
    poolEl = document.getElementById("miner-solo-pool");
    if (top) {
      minerSetText("miner-solo-pool", top.pool);
      if (poolEl) poolEl.title = top.pool;
      share = String(Math.round(top.count));
      if (total) share += " \u00b7 " + Math.round((top.count / total) * 100) + "%";
      minerSetText("miner-solo-share", share);
    } else {
      minerSetText("miner-solo-pool", "\u2014");
      if (poolEl) poolEl.title = "";
      minerSetText("miner-solo-share", "\u2014");
    }
    key = blocks.map(function (row) {
      return row.height + "\t" + row.pool + "\t" + row.date + "\t" + row.ago;
    }).join("\n");
    if (list && key !== minerSolo.key) {
      minerSolo.key = key;
      while (list.firstChild) list.removeChild(list.firstChild);
      frag = document.createDocumentFragment();
      for (i = 0; i < blocks.length; i++) {
        block = blocks[i];
        li = document.createElement("li");
        link = document.createElement("a");
        link.className = "miner-solo-row";
        link.href = "https://mempool.space/block/" + block.height;
        link.target = "_blank";
        link.rel = "noopener";
        id = document.createElement("span");
        id.className = "miner-roster-id";
        name = document.createElement("span");
        name.className = "miner-roster-name";
        name.textContent = "#" + block.height;
        type = document.createElement("span");
        type.className = "miner-roster-type";
        type.textContent = block.pool;
        id.appendChild(name);
        id.appendChild(type);
        figs = document.createElement("span");
        figs.className = "miner-roster-figs";
        date = document.createElement("span");
        date.className = "miner-roster-rate";
        date.textContent = block.date;
        figs.appendChild(date);
        if (block.ago) {
          ago = document.createElement("span");
          ago.className = "miner-roster-best";
          ago.textContent = block.ago;
          figs.appendChild(ago);
        }
        link.appendChild(id);
        link.appendChild(figs);
        li.appendChild(link);
        frag.appendChild(li);
      }
      list.appendChild(frag);
    }
    reveal = host.hidden;
    host.hidden = false;
    if (reveal && host.offsetParent) minerSoloFit();
  }

  function minerSoloLoad() {
    fetch(MINER_SOLO_API, { cache: "no-store", headers: { Accept: "application/json" } })
      .then(function (res) {
        if (!res.ok) throw new Error("solo");
        return res.json();
      })
      .then(function (data) {
        if (!data || typeof data !== "object") throw new Error("solo");
        minerSolo.data = data;
        minerSolo.key = "";
        minerSoloRender();
      })
      .catch(function () {
        minerSolo.data = null;
        minerShown("miner-solo", false);
      });
  }

  function minerBoot() {
    var retry = document.getElementById("miner-retry");
    var tabs = document.getElementById("miner-periods");
    minerSyncTabs();
    if (retry) retry.addEventListener("click", function () { minerRefresh(true); });
    if (tabs) {
      tabs.addEventListener("click", function (event) {
        var btn = event.target.closest("[data-period]");
        if (!btn || !tabs.contains(btn)) return;
        minerSelectPeriod(btn.getAttribute("data-period"));
      });
      tabs.addEventListener("keydown", function (event) {
        var buttons;
        var i;
        var idx = 0;
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight" && event.key !== "Home" && event.key !== "End") return;
        buttons = Array.prototype.slice.call(tabs.querySelectorAll("[data-period]"));
        if (!buttons.length) return;
        for (i = 0; i < buttons.length; i++) {
          if (buttons[i].getAttribute("aria-selected") === "true") idx = i;
        }
        if (event.key === "ArrowRight") idx = (idx + 1) % buttons.length;
        else if (event.key === "ArrowLeft") idx = (idx + buttons.length - 1) % buttons.length;
        else if (event.key === "Home") idx = 0;
        else idx = buttons.length - 1;
        event.preventDefault();
        buttons[idx].focus();
        minerSelectPeriod(buttons[idx].getAttribute("data-period"));
      });
    }
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        minerArm();
        return;
      }
      minerRefresh(false);
      minerArm();
    });
    if (!document.hidden) minerRefresh(false);
    minerSoloLoad();
    minerArm();
  }

  /* Homelab is private: the icon stays hidden until this browser opts in.
     Hosts are never written into the repo; localStorage key "homelab" holds
     { unlocked, mode, tailscaleHost, lanHost }. */
  var homelabState = { unlocked: false, mode: "tailscale", tailscaleHost: "", lanHost: "" };
  var homelabFromQuery = false;

  function homelabIsUnlocked() {
    return homelabState.unlocked === true;
  }

  function homelabLoad() {
    var lab = window.BoombibuHomelab;
    if (!lab) return homelabState;
    try {
      var raw = localStorage.getItem(lab.KEY);
      if (!raw) return lab.normalize(null);
      return lab.normalize(JSON.parse(raw));
    } catch (err) {
      return lab.normalize(null);
    }
  }

  function homelabSave() {
    var lab = window.BoombibuHomelab;
    if (!lab) return;
    try {
      localStorage.setItem(lab.KEY, JSON.stringify({
        unlocked: homelabState.unlocked === true,
        mode: homelabState.mode === "lan" ? "lan" : "tailscale",
        tailscaleHost: homelabState.tailscaleHost,
        lanHost: homelabState.lanHost
      }));
    } catch (err) { /* private mode, or storage full */ }
  }

  function homelabApply() {
    var on = homelabIsUnlocked();
    document.querySelectorAll("[data-homelab-launcher]").forEach(function (el) {
      el.hidden = !on;
    });
  }

  function homelabActiveInput() {
    return document.getElementById(homelabState.mode === "lan" ? "hl-lan" : "hl-tailscale");
  }

  function homelabReflow() {
    var win = document.getElementById("window-homelab");
    if (!win || !isDesktop() || !win.classList.contains("is-open") || win.classList.contains("is-max") || !win.dataset.placed) return;
    /* Keep the grown window above the dock after Host Settings opens. */
    var maxBottom = stage.clientHeight - 96;
    var top = parseFloat(win.style.top) || 0;
    if (top + win.offsetHeight > maxBottom) top = Math.max(8, maxBottom - win.offsetHeight);
    var pos = clamp(win, parseFloat(win.style.left) || 0, top);
    win.style.left = pos.left + "px";
    win.style.top = pos.top + "px";
  }

  function homelabSettings(force) {
    var panel = document.getElementById("hl-settings");
    var gear = document.getElementById("hl-gear");
    var pill = document.getElementById("hl-pill");
    if (!panel) return;
    var open = typeof force === "boolean" ? force : panel.hidden;
    panel.hidden = !open;
    var expanded = open ? "true" : "false";
    if (gear) gear.setAttribute("aria-expanded", expanded);
    if (pill) pill.setAttribute("aria-expanded", expanded);
    homelabReflow();
  }

  function homelabRender() {
    var lab = window.BoombibuHomelab;
    if (!lab) return;
    var host = lab.tidyHost(lab.activeHost(homelabState));
    var pillK = document.getElementById("hl-pill-k");
    var pillV = document.getElementById("hl-pill-v");
    var pill = document.getElementById("hl-pill");
    if (pillK) pillK.hidden = !host;
    if (pillV) pillV.textContent = host || "Set Host IP";
    if (pill) pill.title = host ? "Host " + host : "Set Host IP";
    document.querySelectorAll(".hl-mode").forEach(function (btn) {
      var on = btn.getAttribute("data-mode") === homelabState.mode;
      btn.setAttribute("aria-checked", on ? "true" : "false");
      btn.tabIndex = on ? 0 : -1;
    });
    document.querySelectorAll(".hl-field").forEach(function (field) {
      var input = field.querySelector("input");
      var active = input && ((homelabState.mode === "lan" && input.id === "hl-lan") ||
        (homelabState.mode !== "lan" && input.id === "hl-tailscale"));
      field.classList.toggle("is-active", !!active);
    });
    var httpsOn = false;
    document.querySelectorAll(".hl-card").forEach(function (card) {
      var link = lab.serviceLink(host, homelabState.mode, card.getAttribute("data-hl-http"), card.getAttribute("data-hl-https"));
      var url = link.url;
      var name = card.querySelector(".hl-name");
      var label = card.querySelector(".hl-open-label");
      var port = card.querySelector(".hl-port");
      var service = name ? name.textContent : "service";
      if (port && link.port) port.textContent = ":" + link.port;
      if (link.https) httpsOn = true;
      /* With no usable host the card becomes a "Set Host" button that opens Host Settings.
         An <a> without href leaves the tab order, so give it a role and a tabindex. */
      card.classList.toggle("is-unset", !url);
      if (label) label.textContent = url ? "Open" : "Set Host";
      if (url) {
        card.href = url;
        card.removeAttribute("role");
        card.removeAttribute("tabindex");
        card.setAttribute("aria-label", "Open " + service);
      } else {
        card.removeAttribute("href");
        card.setAttribute("role", "button");
        card.setAttribute("tabindex", "0");
        card.setAttribute("aria-label", "Set Host IP to open " + service);
      }
    });
    var httpsPill = document.getElementById("hl-https");
    if (httpsPill) httpsPill.hidden = !httpsOn;
    var idHost = lab.hostForCopy(host);
    var rustHost = document.getElementById("hl-rust-host");
    if (rustHost) {
      rustHost.textContent = idHost || "Set Host IP";
      rustHost.classList.toggle("is-unset", !idHost);
      rustHost.title = idHost || "Set Host IP";
    }
    var rustCopy = document.getElementById("hl-rust-copy");
    /* A host edit makes the previous "Copied" label stale. */
    if (rustCopy && rustCopy.dataset.copied === "1" && rustCopy.dataset.copiedHost !== (idHost || "")) {
      window.clearTimeout(rustCopy._copyTimer);
      rustCopy.textContent = "Copy";
      rustCopy.classList.remove("is-copied");
      rustCopy.dataset.copied = "";
    }
    if (rustCopy && rustCopy.dataset.copied !== "1") {
      rustCopy.setAttribute("aria-label", idHost ? "Copy " + idHost : "Set Host IP");
    }
  }

  function homelabSetMode(mode) {
    homelabState.mode = mode === "lan" ? "lan" : "tailscale";
    homelabSave();
    homelabRender();
  }

  function homelabNeedHost() {
    homelabSettings(true);
    var input = homelabActiveInput();
    if (input) input.focus();
  }

  function homelabSetUnlocked(on) {
    if (!on) {
      if (/^#homelab(?:[/?]|$)/.test(window.location.hash) && window.history.replaceState) {
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
      }
      var win = document.getElementById("window-homelab");
      if (win && win.classList.contains("is-open")) closeApp(win);
    }
    homelabState.unlocked = !!on;
    homelabSave();
    homelabApply();
    if (!on) {
      var next = isDesktop() ? document.querySelector(".menu-brand") : document.querySelector(".topbar h1");
      if (next) next.focus();
    }
  }

  function homelabToggle() {
    homelabSetUnlocked(!homelabIsUnlocked());
  }

  function homelabBindField(input, key) {
    var lab = window.BoombibuHomelab;
    input.value = homelabState[key];
    input.addEventListener("input", function () {
      homelabState[key] = input.value.trim().slice(0, 200);
      homelabSave();
      homelabRender();
    });
    input.addEventListener("blur", function () {
      var tidy = lab.tidyHost(input.value).slice(0, 200);
      input.value = tidy;
      homelabState[key] = tidy;
      homelabSave();
      homelabRender();
    });
  }

  function homelabBindTriple(el) {
    var taps = 0;
    var timer = 0;
    el.addEventListener("click", function (event) {
      taps += 1;
      window.clearTimeout(timer);
      timer = window.setTimeout(function () { taps = 0; }, 500);
      if (taps < 3 && event.detail < 3) return;
      taps = 0;
      event.preventDefault();
      homelabToggle();
    });
  }

  function homelabConsumeQuery() {
    var params = new URLSearchParams(window.location.search);
    if (!params.has("homelab")) return false;
    var turnOn = params.get("homelab") === "1";
    params.delete("homelab");
    var qs = params.toString();
    if (window.history.replaceState) {
      window.history.replaceState(null, "", window.location.pathname + (qs ? "?" + qs : "") + window.location.hash);
    }
    return turnOn;
  }

  function homelabBind() {
    var modes = document.querySelector(".hl-modes");
    var gear = document.getElementById("hl-gear");
    var pill = document.getElementById("hl-pill");
    var hide = document.getElementById("hl-hide");
    var tail = document.getElementById("hl-tailscale");
    var lan = document.getElementById("hl-lan");
    var title = document.querySelector(".topbar h1");
    if (modes) {
      modes.addEventListener("click", function (event) {
        var btn = event.target.closest("[data-mode]");
        if (!btn || !modes.contains(btn)) return;
        homelabSetMode(btn.getAttribute("data-mode"));
      });
      modes.addEventListener("keydown", function (event) {
        var buttons;
        var idx;
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight" && event.key !== "Home" && event.key !== "End") return;
        buttons = Array.prototype.slice.call(modes.querySelectorAll("[data-mode]"));
        if (!buttons.length) return;
        idx = homelabState.mode === "lan" ? 1 : 0;
        if (event.key === "ArrowRight") idx = (idx + 1) % buttons.length;
        else if (event.key === "ArrowLeft") idx = (idx + buttons.length - 1) % buttons.length;
        else if (event.key === "Home") idx = 0;
        else idx = buttons.length - 1;
        event.preventDefault();
        homelabSetMode(buttons[idx].getAttribute("data-mode"));
        buttons[idx].focus();
      });
    }
    function toggleSettings() {
      var panel = document.getElementById("hl-settings");
      var opening = !panel || panel.hidden;
      homelabSettings();
      if (opening) {
        var input = homelabActiveInput();
        if (input) input.focus();
      }
    }
    if (gear) gear.addEventListener("click", toggleSettings);
    if (pill) pill.addEventListener("click", toggleSettings);
    if (hide) hide.addEventListener("click", function () { homelabSetUnlocked(false); });
    if (tail) homelabBindField(tail, "tailscaleHost");
    if (lan) homelabBindField(lan, "lanHost");
    if (title) homelabBindTriple(title);
    var rustCopy = document.getElementById("hl-rust-copy");
    if (rustCopy) rustCopy.addEventListener("click", function () {
      var lab = window.BoombibuHomelab;
      var text = lab.hostForCopy(lab.tidyHost(lab.activeHost(homelabState)));
      if (!text) {
        window.clearTimeout(rustCopy._copyTimer);
        rustCopy.textContent = "Copy";
        rustCopy.classList.remove("is-copied");
        rustCopy.dataset.copied = "";
        homelabNeedHost();
        return;
      }
      var mark = function (ok) {
        rustCopy.textContent = ok ? "Copied" : "Copy";
        rustCopy.classList.toggle("is-copied", ok);
        rustCopy.dataset.copied = ok ? "1" : "";
        rustCopy.dataset.copiedHost = ok ? text : "";
        window.clearTimeout(rustCopy._copyTimer);
        if (!ok) return;
        rustCopy._copyTimer = window.setTimeout(function () {
          rustCopy.textContent = "Copy";
          rustCopy.classList.remove("is-copied");
          rustCopy.dataset.copied = "";
          homelabRender();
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
    document.querySelectorAll(".hl-card").forEach(function (card) {
      card.addEventListener("click", function (event) {
        if (card.getAttribute("href")) return;
        event.preventDefault();
        homelabNeedHost();
      });
      card.addEventListener("keydown", function (event) {
        if (card.getAttribute("href") || (event.key !== "Enter" && event.key !== " ")) return;
        event.preventDefault();
        homelabNeedHost();
      });
    });
  }

  function homelabInit() {
    if (!window.BoombibuHomelab) return;
    homelabState = homelabLoad();
    if (homelabConsumeQuery()) {
      homelabFromQuery = true;
      if (!homelabState.unlocked) {
        homelabState.unlocked = true;
        homelabSave();
      }
    }
    homelabBind();
    homelabApply();
    homelabRender();
  }

  function modeFromHash() {
    return /^#resume\/game$/.test(window.location.hash) ? "game" : "";
  }

  /* /#resume (or any app id) opens that window directly, so the link can be shared. */
  function appFromHash() {
    var id = window.location.hash.replace(/^#/, "").split(/[/?]/)[0];
    if (!id || !document.getElementById("window-" + id)) return "";
    if (id === "homelab" && !homelabIsUnlocked()) return "";
    return id;
  }

  homelabInit();
  var startApp = appFromHash();
  if (modeFromHash()) pendingMode = "game";
  if (startApp) openApp(startApp);
  else if (homelabFromQuery && homelabIsUnlocked()) openApp("homelab");
  else if (isDesktop()) openApp("about");
  else syncChrome();
  minerBoot();

  /* The embedded dashboard asks the window title to name the open chart. */
  window.addEventListener("message", function (event) {
    if (event.origin !== window.location.origin) return;
    var data = event.data;
    var title = document.getElementById("title-dashboard");
    if (!data || data.source !== "dashboard-chart" || !title) return;
    dashboardChartOpen = !!data.open;
    title.textContent = data.open && data.symbol ? "Dashboard — " + data.symbol : "Dashboard";
  });

  window.addEventListener("hashchange", function () {
    var id = appFromHash();
    if (id) openApp(id);
    if (id === "qr" && payRoot && window.BoombibuPayments) {
      var pay = payFromHash();
      if (pay.channel) window.BoombibuPayments.select(payRoot, pay.channel, false);
      if (/[?&]amount=/.test(window.location.hash)) window.BoombibuPayments.setAmount(payRoot, pay.amount);
    }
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
