/* QR Payment channels, rendered from payments.json (the only copy of the account details).
   Used by the desktop QR Payment window (index.html) and the Classic QR Payment modal
   (site-nav.js). Each page styles the same markup: v2/desktop.css (light), site-nav.css (dark).

   BoombibuPayments.mount(container, opts) -> Promise
     base        site root URL, ending in "/". Images and the JSON load from it.
     idPrefix    keeps element ids unique when two copies are on one page.
     channel     channel id to show first; otherwise the last one picked, then the first.
     onZoom      function (img, button). When set, the QR and an "Enlarge" button open it.
   BoombibuPayments.select(container, channelId, focusTab)
   BoombibuPayments.images(container) -> the QR <img> of every channel, in order.
   BoombibuPayments.save(url, filename, label) -> Promise of "saved" | "shared" | "cancelled" | "opened"

   One channel shows at a time behind a tab list. On a touch screen, Save goes through the share
   sheet, which has "Save Image": the bank app's scanner picks the slip from Photos. */
(function () {
  if (window.BoombibuPayments) return;

  var STORE_KEY = 'qr-channel';
  var dataReady = {};

  var ICON_DOWNLOAD = '<path d="M8 2v8.2M4.8 7.2 8 10.4l3.2-3.2M2.8 11.2v1.5a1 1 0 0 0 1 1h8.4a1 1 0 0 0 1-1v-1.5"/>';
  var ICON_ZOOM = '<path d="M7 2.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM10.3 10.3l3.2 3.2M7 5v4M5 7h4"/>';

  function esc(text) {
    return String(text).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function abs(base, path) {
    return /^[a-z]+:/i.test(path) ? path : base + path.replace(/^\//, '');
  }

  function icon(paths) {
    return '<svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' + paths + '</svg>';
  }

  function load(base) {
    if (!dataReady[base]) {
      dataReady[base] = fetch(base + 'payments.json', { cache: 'no-cache' }).then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      });
      dataReady[base].catch(function () { delete dataReady[base]; });
    }
    return dataReady[base];
  }

  function stored() {
    try { return window.localStorage.getItem(STORE_KEY) || ''; } catch (_) { return ''; }
  }

  function render(data, base, prefix, zoom) {
    var holder = esc(data.holder);
    var tabs = data.channels.map(function (c) {
      return '<button type="button" class="pay-tab" role="tab" id="' + prefix + 'tab-' + esc(c.id) + '" aria-controls="' + prefix + 'panel-' + esc(c.id) + '" aria-selected="false" tabindex="-1" data-channel="' + esc(c.id) + '">' +
        '<img src="' + esc(abs(base, c.logo)) + '" alt="" width="22" height="22" decoding="async">' +
        '<span class="pay-tab-name">' + esc(c.name) + '</span><span class="pay-tab-sub">' + esc(c.sub) + '</span></button>';
    }).join('');

    var panels = data.channels.map(function (c) {
      var id = prefix + 'panel-' + esc(c.id);
      var qrAttrs = zoom
        ? ' role="button" tabindex="0" aria-label="ดู QR ' + esc(c.name) + ' ขนาดใหญ่" data-pay-zoom'
        : '';
      return '<section class="pay-panel" id="' + id + '" role="tabpanel" aria-labelledby="' + prefix + 'tab-' + esc(c.id) + '" data-channel="' + esc(c.id) + '" hidden>' +
        '<figure class="pay-qr-frame"><img class="pay-qr" src="' + esc(abs(base, c.qr)) + '" alt="Thai QR Payment ' + esc(c.name) + ' — ' + holder + '" width="' + Number(c.width) + '" height="' + Number(c.height) + '" decoding="async" data-channel="' + esc(c.name) + '"' + qrAttrs + '></figure>' +
        '<dl class="pay-facts">' +
          '<div class="pay-fact"><dt>ชื่อบัญชี</dt><dd>' + holder + '</dd></div>' +
          '<div class="pay-fact"><dt>เลขที่บัญชี</dt><dd class="pay-fact-num"><span class="account-num" id="' + id + '-num">' + esc(c.account) + '</span>' +
            '<button type="button" class="copy-btn pay-copy" data-pay-copy="' + esc(c.account.replace(/\D/g, '')) + '" aria-describedby="' + id + '-num">Copy</button></dd></div>' +
          '<div class="pay-fact"><dt>' + esc(c.providerLabel) + '</dt><dd class="pay-fact-bank"><img src="' + esc(abs(base, c.logo)) + '" alt="" width="20" height="20" decoding="async">' + esc(c.provider) + '</dd></div>' +
        '</dl>' +
        '<div class="pay-actions">' +
          '<button type="button" class="pay-btn pay-btn--primary" data-pay-save>' + icon(ICON_DOWNLOAD) + 'บันทึก QR</button>' +
          (zoom ? '<button type="button" class="pay-btn" data-pay-zoom>' + icon(ICON_ZOOM) + 'ขยาย QR</button>' : '') +
        '</div>' +
      '</section>';
    }).join('');

    return '<div class="pay-tabs" role="tablist" aria-label="ช่องทางรับเงิน">' + tabs + '</div>' +
      panels +
      '<div class="pay-guide">' +
        '<h4 class="pay-guide-title">วิธีโอน</h4>' +
        '<ol class="pay-steps pay-steps--scan">' +
          '<li>เปิดแอปธนาคารในมือถือ แล้วเลือก<b>สแกน</b></li>' +
          '<li>สแกน QR บนจอนี้</li>' +
          '<li>ตรวจว่าชื่อผู้รับคือ <b>' + holder + '</b> แล้วยืนยัน</li>' +
        '</ol>' +
        '<ol class="pay-steps pay-steps--save">' +
          '<li>กด<b>บันทึก QR</b> เก็บรูปลงเครื่อง</li>' +
          '<li>เปิดแอปธนาคาร เลือก<b>สแกน</b> แล้วเลือกรูปจากคลังภาพ</li>' +
          '<li>ตรวจว่าชื่อผู้รับคือ <b>' + holder + '</b> แล้วยืนยัน</li>' +
        '</ol>' +
      '</div>' +
      '<p class="pay-status" role="status" aria-live="polite"></p>';
  }

  function tabsOf(container) {
    return Array.prototype.slice.call(container.querySelectorAll('.pay-tab'));
  }

  function select(container, channel, focusTab) {
    var tabs = tabsOf(container);
    var tab = tabs.filter(function (t) { return t.getAttribute('data-channel') === channel; })[0] || tabs[0];
    if (!tab) return;
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      var panel = document.getElementById(t.getAttribute('aria-controls'));
      if (panel) panel.hidden = !on;
    });
    if (focusTab) tab.focus();
    try { window.localStorage.setItem(STORE_KEY, tab.getAttribute('data-channel')); } catch (_) { /* private mode */ }
  }

  function images(container) {
    return Array.prototype.slice.call(container.querySelectorAll('.pay-qr'));
  }

  function filename(url) {
    try { return new URL(url, location.href).pathname.split('/').pop() || 'qr-payment.png'; }
    catch (_) { return 'qr-payment.png'; }
  }

  function downloadBlob(blob, name) {
    var objectUrl = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = objectUrl;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(objectUrl); }, 1000);
  }

  function save(url, name, label) {
    name = name || filename(url);
    var touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    return fetch(url).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.blob();
    }).then(function (blob) {
      var file = null;
      try { file = new File([blob], name, { type: blob.type || 'image/png' }); } catch (_) { file = null; }
      if (touch && file && navigator.canShare && navigator.canShare({ files: [file] })) {
        return navigator.share({ files: [file], title: label }).then(function () { return 'shared'; }, function (err) {
          if (err && err.name === 'AbortError') return 'cancelled';
          downloadBlob(blob, name);
          return 'saved';
        });
      }
      downloadBlob(blob, name);
      return 'saved';
    }).catch(function () {
      window.open(url, '_blank', 'noopener');
      return 'opened';
    });
  }

  function writeClipboard(text, host) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      host.appendChild(area);
      area.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (_) { ok = false; }
      area.remove();
      if (ok) resolve(); else reject(new Error('copy failed'));
    });
  }

  function announce(container, text) {
    var status = container.querySelector('.pay-status');
    if (!status) return;
    status.textContent = '';
    setTimeout(function () { status.textContent = text; }, 30);
  }

  function bind(container) {
    container.addEventListener('click', function (event) {
      var target = event.target;
      if (!(target instanceof Element)) return;

      var tab = target.closest('.pay-tab');
      if (tab && container.contains(tab)) { select(container, tab.getAttribute('data-channel'), false); return; }

      if (target.closest('[data-pay-retry]')) { mount(container, container._payOpts); return; }

      var panel = target.closest('.pay-panel');
      if (!panel) return;
      var img = panel.querySelector('.pay-qr');

      var copyBtn = target.closest('[data-pay-copy]');
      if (copyBtn) {
        var done = function (ok) {
          copyBtn.textContent = ok ? 'Copied' : "Couldn't copy";
          copyBtn.classList.toggle('is-copied', ok);
          clearTimeout(copyBtn._payTimer);
          copyBtn._payTimer = setTimeout(function () {
            copyBtn.textContent = 'Copy';
            copyBtn.classList.remove('is-copied');
          }, 1500);
        };
        writeClipboard(copyBtn.getAttribute('data-pay-copy'), copyBtn.parentNode).then(function () {
          done(true);
          announce(container, 'คัดลอกเลขที่บัญชีแล้ว');
        }, function () { done(false); });
        return;
      }

      var zoom = target.closest('[data-pay-zoom]');
      if (zoom && container._payOpts.onZoom) { container._payOpts.onZoom(img, zoom); return; }

      var saveBtn = target.closest('[data-pay-save]');
      if (saveBtn && saveBtn.getAttribute('aria-busy') !== 'true') {
        var label = 'QR ' + img.getAttribute('data-channel');
        saveBtn.setAttribute('aria-busy', 'true');
        save(img.currentSrc || img.src, null, label).then(function (result) {
          saveBtn.removeAttribute('aria-busy');
          if (result === 'saved') announce(container, 'บันทึก ' + label + ' แล้ว');
        });
      }
    });

    container.addEventListener('keydown', function (event) {
      var target = event.target;
      if (!(target instanceof Element)) return;
      if (target.matches('.pay-qr[data-pay-zoom]') && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        if (container._payOpts.onZoom) container._payOpts.onZoom(target, target);
        return;
      }
      if (!target.matches('.pay-tab')) return;
      var tabs = tabsOf(container);
      var i = tabs.indexOf(target);
      var next = null;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = tabs[(i + 1) % tabs.length];
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = tabs[(i - 1 + tabs.length) % tabs.length];
      else if (event.key === 'Home') next = tabs[0];
      else if (event.key === 'End') next = tabs[tabs.length - 1];
      if (!next) return;
      event.preventDefault();
      select(container, next.getAttribute('data-channel'), true);
    });
  }

  function mount(container, opts) {
    opts = opts || {};
    var base = opts.base || new URL('/', location.href).href;
    container._payOpts = opts;
    if (!container._payBound) {
      container._payBound = true;
      bind(container);
    }
    container.setAttribute('aria-busy', 'true');
    var slot = container.querySelector('.pay-body') || container;
    return load(base).then(function (data) {
      slot.innerHTML = render(data, base, opts.idPrefix || 'pay-', !!opts.onZoom);
      select(container, opts.channel || stored(), false);
    }, function () {
      slot.innerHTML = '<p class="pay-error">โหลดข้อมูลบัญชีไม่สำเร็จ <button type="button" class="pay-retry" data-pay-retry>ลองอีกครั้ง</button></p>';
    }).then(function () { container.removeAttribute('aria-busy'); });
  }

  window.BoombibuPayments = { mount: mount, select: select, images: images, save: save };
})();
