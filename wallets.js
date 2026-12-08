/* Wallet addresses, rendered from wallets.json (the only copy of them).
   Used by the desktop Digital Asset window (index.html) and the Classic
   Digital Asset modal (site-nav.js). Each page styles the same markup:
   v2/desktop.css (light) and site-nav.css (dark).

   BoombibuWallets.mount(container, { base, idPrefix })
     base      site root URL, ending in "/". Relative icon paths and the JSON load from it.
     idPrefix  keeps element ids unique when two copies are on one page. */
(function () {
  if (window.BoombibuWallets) return;

  var dataReady = {};
  var qrReady = null;

  var ICON_COPY = '<path class="wl-ico-copy" d="M5.5 5.5V3a1.2 1.2 0 0 1 1.2-1.2H13A1.2 1.2 0 0 1 14.2 3v6.3a1.2 1.2 0 0 1-1.2 1.2h-2.5M3 5.5h6.3a1.2 1.2 0 0 1 1.2 1.2V13a1.2 1.2 0 0 1-1.2 1.2H3A1.2 1.2 0 0 1 1.8 13V6.7A1.2 1.2 0 0 1 3 5.5z"/>' +
    '<path class="wl-ico-check" d="M3.5 8.4l2.9 2.9 6.1-6.6"/>';
  var ICON_QR = '<path d="M2 2h4.5v4.5H2zM9.5 2H14v4.5H9.5zM2 9.5h4.5V14H2zM9.5 9.5h2v2h-2zM12 12h2v2h-2zM12 9.5h2M9.5 12.5V14"/>';

  function esc(text) {
    return String(text).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function abs(base, path) {
    return /^[a-z]+:/i.test(path) ? path : base + path.replace(/^\//, '');
  }

  function load(base) {
    if (!dataReady[base]) {
      dataReady[base] = fetch(base + 'wallets.json', { cache: 'no-cache' }).then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      });
      dataReady[base].catch(function () { delete dataReady[base]; });
    }
    return dataReady[base];
  }

  function loadQr(base) {
    if (window.qrcode) return Promise.resolve();
    if (qrReady) return qrReady;
    qrReady = new Promise(function (resolve, reject) {
      var tag = document.createElement('script');
      tag.src = base + 'vendor/qrcode.min.js';
      tag.onload = resolve;
      tag.onerror = function () { qrReady = null; reject(new Error('qr')); };
      document.head.appendChild(tag);
    });
    return qrReady;
  }

  /* Groups of four from the end, so the last group (the one people compare first) is always
     whole. The prefix (0x, bc1) stands apart; the first and last groups are bold. <wbr> lets
     the line break between groups only, and none of it adds characters to a copy. */
  function chunked(addr) {
    var prefix = (/^(0x|bc1|tb1)/i.exec(addr) || [''])[0];
    var rest = addr.slice(prefix.length);
    var parts = [];
    for (var end = rest.length; end > 0; end -= 4) parts.unshift(rest.slice(Math.max(0, end - 4), end));
    if (prefix) parts.unshift(prefix);
    return parts.map(function (part, i) {
      var cls = 'wl-chunk';
      if (i === parts.length - 1 || i === (prefix ? 1 : 0)) cls += ' wl-chunk-key';
      if (prefix && i === 0) cls += ' wl-chunk-prefix';
      return (i ? '<wbr>' : '') + '<span class="' + cls + '">' + esc(part) + '</span>';
    }).join('');
  }

  function qrText(data, a) {
    var net = data.networks[a.network] || {};
    return (net.uri || '') + a.address;
  }

  function render(data, base, prefix) {
    var evmMark = '<sup aria-hidden="true">*</sup>';
    var html = data.providers.map(function (p) {
      var rows = p.addresses.map(function (a) {
        var id = prefix + a.id;
        var net = data.networks[a.network] || {};
        var isEvm = a.network === 'evm';
        var plain = !/^(0x|bc1|tb1)/i.test(a.address);
        return '<li class="wl-addr" data-net="' + esc(a.network) + '">' +
          '<div class="wl-main">' +
            '<p class="wl-chip"><img src="' + esc(abs(base, a.icon)) + '" alt="" width="16" height="16">' + esc(a.label) + (isEvm ? evmMark : '') + '</p>' +
            '<p class="wl-address" id="' + id + '-addr">' + (plain ? esc(a.address) : chunked(a.address)) + '</p>' +
          '</div>' +
          '<div class="wl-actions">' +
            '<button type="button" class="wl-btn" data-wl-copy="' + esc(a.address) + '" aria-describedby="' + id + '-addr">' +
              '<svg aria-hidden="true" viewBox="0 0 16 16">' + ICON_COPY + '</svg><span class="wl-copy-label">Copy</span></button>' +
            '<button type="button" class="wl-btn" data-wl-qr="' + esc(qrText(data, a)) + '" aria-expanded="false" aria-controls="' + id + '-qr" aria-describedby="' + id + '-addr">' +
              '<svg aria-hidden="true" viewBox="0 0 16 16">' + ICON_QR + '</svg><span>QR</span></button>' +
          '</div>' +
          '<div class="wl-qr" id="' + id + '-qr" hidden>' +
            '<div class="wl-qr-code" role="img" aria-label="QR code for the ' + esc(p.name + ' ' + a.label) + ' address"></div>' +
            (net.note ? '<p class="wl-qr-note">' + esc(net.note) + '</p>' : '') +
          '</div>' +
        '</li>';
      }).join('');
      return '<section class="wl-group" aria-labelledby="' + prefix + p.id + '-title">' +
        '<h3 class="wl-group-title" id="' + prefix + p.id + '-title"><img src="' + esc(abs(base, p.icon)) + '" alt="" width="24" height="24">' + esc(p.name) + '</h3>' +
        '<ul class="wl-list" role="list">' + rows + '</ul>' +
      '</section>';
    }).join('');

    if (data.evmNetworks && data.evmNetworks.length) {
      html += '<section class="wl-nets" aria-labelledby="' + prefix + 'evm-nets">' +
        '<h3 class="wl-nets-title" id="' + prefix + 'evm-nets">' + evmMark + 'EVM addresses work on these networks and tokens</h3>' +
        '<ul class="wl-tags" role="list">' + data.evmNetworks.map(function (n) {
          return '<li><img src="' + esc(abs(base, n.icon)) + '" alt="" width="18" height="18" onerror="this.remove()">' + esc(n.name) + '</li>';
        }).join('') + '</ul></section>';
    }
    return html;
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

  function onClick(container, base, event) {
    var copyBtn = event.target.closest('[data-wl-copy]');
    if (copyBtn && container.contains(copyBtn)) {
      var label = copyBtn.querySelector('.wl-copy-label');
      var done = function (ok) {
        label.textContent = ok ? 'Copied' : "Couldn't copy";
        copyBtn.classList.toggle('is-copied', ok);
        clearTimeout(copyBtn._wlTimer);
        copyBtn._wlTimer = setTimeout(function () {
          label.textContent = 'Copy';
          copyBtn.classList.remove('is-copied');
        }, 1500);
      };
      writeClipboard(copyBtn.getAttribute('data-wl-copy'), copyBtn.parentNode).then(function () { done(true); }, function () { done(false); });
      return;
    }

    var qrBtn = event.target.closest('[data-wl-qr]');
    if (qrBtn && container.contains(qrBtn)) {
      var panel = document.getElementById(qrBtn.getAttribute('aria-controls'));
      var show = panel.hidden;
      panel.hidden = !show;
      qrBtn.setAttribute('aria-expanded', String(show));
      if (!show) return;
      var box = panel.querySelector('.wl-qr-code');
      if (!box.firstChild) {
        loadQr(base).then(function () {
          var qr = window.qrcode(0, 'M');
          qr.addData(qrBtn.getAttribute('data-wl-qr'));
          qr.make();
          box.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
        }).catch(function () { box.textContent = 'QR code unavailable'; });
      }
      var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      panel.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
      return;
    }

    if (event.target.closest('[data-wl-retry]')) mount(container, { base: base, idPrefix: container._wlPrefix });
  }

  function mount(container, opts) {
    opts = opts || {};
    var base = opts.base || new URL('/', location.href).href;
    var prefix = opts.idPrefix || 'wl-';
    container._wlPrefix = prefix;
    if (!container._wlBound) {
      container._wlBound = true;
      container.addEventListener('click', function (event) { onClick(container, base, event); });
    }
    container.setAttribute('aria-busy', 'true');
    if (!container.firstChild) container.innerHTML = '<p class="wl-status">Loading addresses…</p>';
    return load(base).then(function (data) {
      container.innerHTML = render(data, base, prefix);
    }, function () {
      container.innerHTML = '<p class="wl-status">Couldn\'t load the wallet addresses. <button type="button" class="wl-retry" data-wl-retry>Try again</button></p>';
    }).then(function () { container.removeAttribute('aria-busy'); });
  }

  window.BoombibuWallets = { mount: mount };
})();
