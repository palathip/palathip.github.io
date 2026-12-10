(function () {
  var script = document.currentScript;
  if (!script || !document.body) return;

  var rootUrl = new URL('./', script.src);

  function pageId() {
    var path = location.pathname.replace(/\\/g, '/');
    if (/\/dashboard(?:\/|\/index\.html)?$/.test(path)) return 'dashboard';
    if (/\/gen-flights(?:\/|\/index\.html)?$/.test(path)) return 'flights';
    if (/\/resume\.html$/.test(path)) return 'resume';
    return 'home';
  }

  function href(rel) {
    return new URL(rel, rootUrl).href;
  }

  if (document.head) {
    var hasMono = false;
    var fontLinks = document.querySelectorAll('link[rel="stylesheet"]');
    for (var i = 0; i < fontLinks.length; i++) {
      if ((fontLinks[i].href || '').indexOf('JetBrains+Mono') !== -1) hasMono = true;
    }
    if (!hasMono) {
      var font = document.createElement('link');
      font.rel = 'stylesheet';
      font.href = 'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@600;700&display=swap';
      document.head.appendChild(font);
    }
  }

  var page = pageId();
  var homeHref = href('v1/');
  var items = [
    { id: 'home', label: 'Home', href: homeHref },
    { id: 'resume', label: 'Resume', href: href('resume.html') },
    { id: 'asset', label: 'Digital Asset', href: '#digital-asset', linkId: 'navAssetLink' },
    { id: 'qr', label: 'QR Payment', href: '#qr', linkId: 'navQrLink' },
    { id: 'dashboard', label: 'My Dashboard', href: href('dashboard/index.html') },
    { id: 'flights', label: 'Gen Flights', href: href('gen-flights/index.html') }
  ];

  var links = items.map(function (item) {
    var active = item.id === page;
    return '<li><a href="' + item.href + '"' +
      (item.linkId ? ' id="' + item.linkId + '"' : '') +
      (active ? ' class="active" aria-current="page"' : '') +
      '>' + item.label + '</a></li>';
  }).join('');

  var header = document.createElement('header');
  header.className = 'site-header';
  header.innerHTML =
    '<div class="site-brand">' +
      '<a class="logo" href="' + homeHref + '">BOOMBIBU</a>' +
      '<div class="site-switch">' +
        '<button class="site-switch-btn" type="button" aria-haspopup="menu" aria-expanded="false" aria-controls="site-switch-menu" title="Switch site version">' +
          '<svg class="site-switch-ico" aria-hidden="true" viewBox="0 0 20 20"><rect x="2.5" y="3.5" width="15" height="10" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M7 16.5h6M10 13.5v3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>' +
          '<span class="sr-only">Site version: </span><span class="site-switch-text">Classic</span>' +
          '<svg class="site-switch-caret" aria-hidden="true" viewBox="0 0 12 12"><path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
        '</button>' +
        '<div class="site-switch-menu" id="site-switch-menu" role="menu" hidden>' +
          '<a role="menuitem" class="site-switch-item" href="' + href('') + '">' +
            '<svg aria-hidden="true" viewBox="0 0 20 20"><rect x="2.5" y="3.5" width="15" height="10" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M7 16.5h6M10 13.5v3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>' +
            '<span><strong>Desktop</strong><small>macOS-style home</small></span>' +
          '</a>' +
          '<a role="menuitem" class="site-switch-item is-current" href="' + homeHref + '" aria-current="true">' +
            '<svg aria-hidden="true" viewBox="0 0 20 20"><rect x="3" y="3" width="14" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M3 7.5h14" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>' +
            '<span><strong>Classic</strong><small>Current version</small></span>' +
            '<svg class="site-switch-check" aria-hidden="true" viewBox="0 0 16 16"><path d="M3.5 8.5 6.5 11.5 12.5 4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
          '</a>' +
        '</div>' +
      '</div>' +
    '</div>' +
    '<nav class="site-nav" aria-label="Main">' +
      '<button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-menu">' +
        '<span class="nav-toggle-icon" aria-hidden="true"></span>' +
        '<span class="sr-only">Menu</span>' +
      '</button>' +
      '<ul class="nav-links" id="site-menu">' + links + '</ul>' +
    '</nav>';

  document.body.insertBefore(header, document.body.firstChild);

  var switchBtn = header.querySelector('.site-switch-btn');
  var switchMenu = header.querySelector('.site-switch-menu');

  function setSwitchOpen(open, returnFocus) {
    switchBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    switchMenu.hidden = !open;
    if (open) {
      var first = switchMenu.querySelector('.site-switch-item');
      if (first) first.focus();
    } else if (returnFocus) {
      switchBtn.focus();
    }
  }

  switchBtn.addEventListener('click', function () {
    setSwitchOpen(switchMenu.hidden);
  });

  document.addEventListener('click', function (event) {
    if (!switchMenu.hidden && !event.target.closest('.site-switch')) setSwitchOpen(false);
  });

  document.addEventListener('keydown', function (event) {
    if (switchMenu.hidden) return;
    var items = Array.prototype.slice.call(switchMenu.querySelectorAll('.site-switch-item'));
    var i = items.indexOf(document.activeElement);
    if (event.key === 'Escape') { event.preventDefault(); setSwitchOpen(false, true); }
    else if (event.key === 'ArrowDown') { event.preventDefault(); items[(i + 1) % items.length].focus(); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
    else if (event.key === 'Tab') setSwitchOpen(false);
  });

  var navToggle = header.querySelector('.nav-toggle');
  var siteMenu = header.querySelector('#site-menu');

  function setNavOpen(open) {
    navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    siteMenu.classList.toggle('is-open', open);
  }

  navToggle.addEventListener('click', function () {
    setNavOpen(navToggle.getAttribute('aria-expanded') !== 'true');
  });

  siteMenu.addEventListener('click', function (event) {
    if (event.target.closest('a')) setNavOpen(false);
  });

  document.addEventListener('click', function (event) {
    if (!header.contains(event.target)) setNavOpen(false);
  });

  window.addEventListener('resize', function () {
    if (window.innerWidth > 920) setNavOpen(false);
  });

  var CLOSE_ICON = '<svg aria-hidden="true" viewBox="0 0 16 16"><path d="M4 4l8 8M12 4l-8 8"/></svg>';
  var modalHtml =
    '<div class="asset-modal-overlay pay-modal-overlay" id="qrModal">' +
      '<div class="asset-modal pay-modal" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="qrModalTitle" aria-describedby="qrModalLead">' +
        '<button type="button" class="asset-modal-close" id="qrModalClose" aria-label="Close">' + CLOSE_ICON + '</button>' +
        '<div class="pay" id="qrPay">' +
          '<div class="asset-modal-header pay-head">' +
            '<h2 id="qrModalTitle">QR Payment</h2>' +
            '<p id="qrModalLead">\u0e17\u0e31\u0e49\u0e07\u0e2a\u0e2d\u0e07\u0e1a\u0e31\u0e0d\u0e0a\u0e35\u0e23\u0e31\u0e1a\u0e42\u0e2d\u0e19\u0e44\u0e14\u0e49\u0e08\u0e32\u0e01\u0e17\u0e38\u0e01\u0e18\u0e19\u0e32\u0e04\u0e32\u0e23\u0e1c\u0e48\u0e32\u0e19 Thai QR</p>' +
          '</div>' +
          '<div class="pay-body"><p class="pay-loading">\u0e01\u0e33\u0e25\u0e31\u0e07\u0e42\u0e2b\u0e25\u0e14\u0e1a\u0e31\u0e0d\u0e0a\u0e35\u2026</p></div>' +
        '</div>' +
      '</div>' +
    '</div>' +
    '<div class="asset-modal-overlay" id="assetModal">' +
      '<div class="asset-modal" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="assetModalTitle" aria-describedby="assetModalLead">' +
        '<button type="button" class="asset-modal-close" id="assetModalClose" aria-label="Close">' + CLOSE_ICON + '</button>' +
        '<div class="asset-modal-header">' +
          '<h2 id="assetModalTitle">Digital Asset</h2>' +
          '<p id="assetModalLead">Pick the address for the network you send on, then copy it or scan its QR code.</p>' +
        '</div>' +
        '<div class="wl" id="assetWallets"></div>' +
      '</div>' +
    '</div>';
  var holder = document.createElement('div');
  holder.innerHTML = modalHtml;
  while (holder.firstChild) document.body.appendChild(holder.firstChild);

  /* ---------- Dialogs: QR Payment and Digital Asset share one shell and one set of rules ---------- */
  var qrModal = document.getElementById('qrModal');
  var assetModal = document.getElementById('assetModal');
  var dialogs = [qrModal, assetModal];
  var DIALOG_HASH = { qrModal: /^#qr(\/|\?|$)/, assetModal: /^#digital-asset$/ };
  var returnFocus = null;

  function openDialog(overlay) {
    if (overlay.classList.contains('active')) return;
    dialogs.forEach(function (d) { if (d !== overlay) d.classList.remove('active'); });
    if (!returnFocus) returnFocus = document.activeElement;
    overlay.classList.add('active');
    document.body.style.overflow = 'hidden';
    overlay.querySelector('.asset-modal').focus({ preventScroll: true });
  }

  function closeDialog(overlay) {
    if (!overlay.classList.contains('active')) return;
    overlay.classList.remove('active');
    document.body.style.overflow = '';
    if (DIALOG_HASH[overlay.id].test(location.hash) && history.replaceState) history.replaceState(null, '', location.pathname + location.search);
    var back = returnFocus;
    returnFocus = null;
    if (back && back.focus) back.focus({ preventScroll: true });
  }

  function openDialogEl() {
    return dialogs.filter(function (d) { return d.classList.contains('active'); })[0] || null;
  }

  dialogs.forEach(function (overlay) {
    overlay.addEventListener('click', function (event) {
      if (event.target === overlay) closeDialog(overlay);
    });
    overlay.querySelector('.asset-modal-close').addEventListener('click', function () { closeDialog(overlay); });
    /* Keep Tab inside the open dialog. */
    overlay.addEventListener('keydown', function (event) {
      if (event.key !== 'Tab') return;
      var items = Array.prototype.filter.call(overlay.querySelectorAll('button, [tabindex="0"]'), function (b) {
        return b.offsetParent !== null && b.tabIndex !== -1;
      });
      if (!items.length) return;
      var first = items[0], last = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === overlay.querySelector('.asset-modal'))) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
  });

  /* ---------- Scripts that render the dialogs' data, loaded once ---------- */
  function loadScript(name, global) {
    if (window[global]) return Promise.resolve();
    return new Promise(function (resolve, reject) {
      var tag = document.createElement('script');
      tag.src = href(name);
      tag.onload = resolve;
      tag.onerror = reject;
      document.head.appendChild(tag);
    });
  }

  /* QR Payment: channels come from payments.json (payments.js renders them). */
  var qrPay = document.getElementById('qrPay');
  var paymentsReady = null;

  /* #qr/kbank?amount=500 -> { channel: 'kbank', amount: '500' }. payments.js has the full parser,
     but it loads only when the modal opens, so this one reads the hash before that. */
  function payFromHash() {
    var m = /^#qr(?:\/([a-z]+))?\/?(?:\?(?:.*&)?amount=([^&]*))?/.exec(location.hash);
    if (!m) return { channel: '', amount: null };
    var amount = null;
    if (m[2] != null) {
      try { amount = decodeURIComponent(m[2]); } catch (_) { amount = ''; }
    }
    return { channel: m[1] || '', amount: amount };
  }

  function openQrModal(channel, amount) {
    openDialog(qrModal);
    if (!paymentsReady) {
      paymentsReady = loadScript('payments.js', 'BoombibuPayments').then(function () {
        return window.BoombibuPayments.mount(qrPay, { base: rootUrl.href, idPrefix: 'sn-pay-', channel: channel, amount: amount || '' });
      }, function () {
        paymentsReady = null;
        qrPay.querySelector('.pay-body').innerHTML = '<p class="pay-error">\u0e42\u0e2b\u0e25\u0e14\u0e02\u0e49\u0e2d\u0e21\u0e39\u0e25\u0e1a\u0e31\u0e0d\u0e0a\u0e35\u0e44\u0e21\u0e48\u0e2a\u0e33\u0e40\u0e23\u0e47\u0e08</p>';
      });
    } else {
      paymentsReady.then(function () {
        if (channel) window.BoombibuPayments.select(qrPay, channel, false);
        if (amount != null) window.BoombibuPayments.setAmount(qrPay, amount);
      });
    }
  }

  /* Digital Asset: addresses come from wallets.json (wallets.js renders them). */
  var assetWallets = document.getElementById('assetWallets');
  loadScript('wallets.js', 'BoombibuWallets').then(function () {
    window.BoombibuWallets.mount(assetWallets, { base: rootUrl.href, idPrefix: 'sn-' });
  }, function () {
    assetWallets.innerHTML = '<p class="wl-status">Couldn\'t load the wallet addresses.</p>';
  });

  document.getElementById('navQrLink').addEventListener('click', function (event) {
    event.preventDefault();
    openQrModal('');
  });
  document.getElementById('navAssetLink').addEventListener('click', function (event) {
    event.preventDefault();
    openDialog(assetModal);
  });

  document.addEventListener('click', function (event) {
    if (!(event.target instanceof Element)) return;
    if (event.target.closest('#qrServiceItem')) openQrModal('');
    else if (event.target.closest('#assetServiceItem')) openDialog(assetModal);
  });

  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape') return;
    var open = openDialogEl();
    if (open) closeDialog(open);
    else setNavOpen(false);
  });

  function openFromHash() {
    if (location.hash === '#digital-asset') openDialog(assetModal);
    else if (/^#qr(\/|\?|$)/.test(location.hash)) {
      var pay = payFromHash();
      openQrModal(pay.channel, pay.amount);
    }
  }

  openFromHash();
  window.addEventListener('hashchange', openFromHash);
})();
