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

  var modalHtml = "<!-- QR Payment: \u0e40\u0e25\u0e37\u0e2d\u0e01\u0e0a\u0e48\u0e2d\u0e07\u0e17\u0e32\u0e07 -->\n  <div class=\"qr-modal-overlay\" id=\"qrPickerModal\">\n    <div class=\"qr-picker-modal\">\n      <button type=\"button\" class=\"qr-modal-close\" id=\"qrPickerClose\" aria-label=\"\u0e1b\u0e34\u0e14\">\u00d7</button>\n      <div class=\"qr-modal-header\">\n        <h2>QR Payment</h2>\n        <p>\u0e40\u0e25\u0e37\u0e2d\u0e01\u0e0a\u0e48\u0e2d\u0e07\u0e17\u0e32\u0e07\u0e23\u0e31\u0e1a\u0e40\u0e07\u0e34\u0e19</p>\n      </div>\n      <div class=\"qr-picker-grid\">\n        <button type=\"button\" class=\"qr-picker-btn\" id=\"qrPickKbank\" aria-label=\"KBANK \u2014 Thai QR \u0e01\u0e2a\u0e34\u0e01\u0e23\u0e44\u0e17\u0e22\">\n          <img src=\"images/kbank-logo.png\" alt=\"\" class=\"qr-picker-icon\" width=\"64\" height=\"64\" decoding=\"async\">\n          <span class=\"qr-picker-label qr-picker-label--kbank\">KBANK</span>\n        </button>\n        <button type=\"button\" class=\"qr-picker-btn\" id=\"qrPickMake\" aria-label=\"MAKE by KBANK\">\n          <img src=\"images/make-by-kbank-logo.png\" alt=\"\" class=\"qr-picker-icon qr-picker-icon--make\" width=\"64\" height=\"64\" decoding=\"async\">\n          <span class=\"qr-picker-label qr-picker-label--make\">MAKE</span>\n        </button>\n      </div>\n    </div>\n  </div>\n\n  <!-- QR Payment Modal (KBANK) -->\n  <div class=\"qr-modal-overlay\" id=\"qrModal\">\n    <div class=\"qr-modal\">\n      <button type=\"button\" class=\"qr-modal-close\" id=\"qrModalClose\" aria-label=\"\u0e1b\u0e34\u0e14\">\u00d7</button>\n      <div class=\"qr-modal-header\">\n        <h2>Thai QR Payment</h2>\n        <p>\u0e2a\u0e41\u0e01\u0e19 QR \u0e40\u0e1e\u0e37\u0e48\u0e2d\u0e42\u0e2d\u0e19\u0e40\u0e07\u0e34\u0e19</p>\n        <span class=\"qr-channel-badge\">KBANK</span>\n      </div>\n      <img src=\"images/qr-payment.png\" alt=\"QR Payment - \u0e19\u0e32\u0e22 \u0e1e\u0e25\u0e32\u0e18\u0e34\u0e1b \u0e27\u0e38\u0e12\u0e34\u0e1b\u0e23\u0e30\u0e22\u0e39\u0e23\" class=\"qr-modal-image\">\n      <div class=\"qr-modal-info\">\n        <div class=\"qr-modal-info-item\">\n          <span class=\"qr-modal-info-label\">\u0e0a\u0e37\u0e48\u0e2d</span>\n          <span class=\"qr-modal-info-value\">\u0e19\u0e32\u0e22 \u0e1e\u0e25\u0e32\u0e18\u0e34\u0e1b \u0e27\u0e38\u0e12\u0e34\u0e1b\u0e23\u0e30\u0e22\u0e39\u0e23</span>\n        </div>\n        <div class=\"qr-modal-info-item\">\n          <span class=\"qr-modal-info-label\">\u0e1a\u0e31\u0e0d\u0e0a\u0e35</span>\n          <div class=\"qr-modal-account-row\">\n            <span class=\"account-num\">517-2-15834-1</span>\n            <button type=\"button\" class=\"qr-copy-btn\" id=\"qrCopyBtn\" data-copy=\"517-2-15834-1\">Copy</button>\n          </div>\n        </div>\n        <div class=\"qr-modal-info-item\">\n          <span class=\"qr-modal-info-label\">\u0e18\u0e19\u0e32\u0e04\u0e32\u0e23</span>\n          <span class=\"qr-modal-info-value qr-bank-value\"><img src=\"images/kbank-logo.png\" alt=\"\" class=\"qr-bank-icon\" onerror=\"this.style.display='none'\">\u0e01\u0e2a\u0e34\u0e01\u0e23\u0e44\u0e17\u0e22</span>\n        </div>\n        <div class=\"qr-modal-info-footer\">\u2713 \u0e23\u0e31\u0e1a\u0e40\u0e07\u0e34\u0e19\u0e44\u0e14\u0e49\u0e08\u0e32\u0e01\u0e17\u0e38\u0e01\u0e18\u0e19\u0e32\u0e04\u0e32\u0e23</div>\n      </div>\n    </div>\n  </div>\n\n  <!-- QR Payment Modal (MAKE) \u2014 \u0e42\u0e04\u0e23\u0e07\u0e2a\u0e23\u0e49\u0e32\u0e07\u0e40\u0e14\u0e35\u0e22\u0e27\u0e01\u0e31\u0e1a KBANK -->\n  <div class=\"qr-modal-overlay\" id=\"makeQrModal\">\n    <div class=\"qr-modal\">\n      <button type=\"button\" class=\"qr-modal-close\" id=\"makeQrModalClose\" aria-label=\"\u0e1b\u0e34\u0e14\">\u00d7</button>\n      <div class=\"qr-modal-header\">\n        <h2>Thai QR Payment</h2>\n        <p>\u0e2a\u0e41\u0e01\u0e19 QR \u0e40\u0e1e\u0e37\u0e48\u0e2d\u0e42\u0e2d\u0e19\u0e40\u0e07\u0e34\u0e19</p>\n        <span class=\"qr-channel-badge qr-channel-badge-make\">MAKE</span>\n      </div>\n      <img src=\"images/qr-payment-make.png\" alt=\"QR Payment MAKE \u2014 \u0e19\u0e32\u0e22 \u0e1e\u0e25\u0e32\u0e18\u0e34\u0e1b \u0e27\u0e38\u0e12\u0e34\u0e1b\u0e23\u0e30\u0e22\u0e39\u0e23\" class=\"qr-modal-image\">\n      <div class=\"qr-modal-info\">\n        <div class=\"qr-modal-info-item\">\n          <span class=\"qr-modal-info-label\">\u0e0a\u0e37\u0e48\u0e2d</span>\n          <span class=\"qr-modal-info-value\">\u0e19\u0e32\u0e22 \u0e1e\u0e25\u0e32\u0e18\u0e34\u0e1b \u0e27\u0e38\u0e12\u0e34\u0e1b\u0e23\u0e30\u0e22\u0e39\u0e23</span>\n        </div>\n        <div class=\"qr-modal-info-item\">\n          <span class=\"qr-modal-info-label\">\u0e1a\u0e31\u0e0d\u0e0a\u0e35</span>\n          <div class=\"qr-modal-account-row\">\n            <span class=\"account-num\">093-1-36473-1</span>\n            <button type=\"button\" class=\"qr-copy-btn\" id=\"makeQrCopyBtn\" data-copy=\"093-1-36473-1\">Copy</button>\n          </div>\n        </div>\n        <div class=\"qr-modal-info-item\">\n          <span class=\"qr-modal-info-label\">\u0e0a\u0e48\u0e2d\u0e07\u0e17\u0e32\u0e07</span>\n          <span class=\"qr-modal-info-value qr-bank-value\"><img src=\"images/make-by-kbank-logo.png\" alt=\"\" class=\"qr-bank-icon qr-bank-icon--rounded\" onerror=\"this.style.display='none'\">MAKE by KBANK</span>\n        </div>\n        <div class=\"qr-modal-info-footer\">\u2713 \u0e23\u0e31\u0e1a\u0e40\u0e07\u0e34\u0e19\u0e44\u0e14\u0e49\u0e08\u0e32\u0e01\u0e17\u0e38\u0e01\u0e18\u0e19\u0e32\u0e04\u0e32\u0e23</div>\n      </div>\n    </div>\n  </div>\n\n  <!-- Digital Asset Modal -->\n  <div class=\"asset-modal-overlay\" id=\"assetModal\">\n    <div class=\"asset-modal\" tabindex=\"-1\" role=\"dialog\" aria-modal=\"true\" aria-labelledby=\"assetModalTitle\" aria-describedby=\"assetModalLead\">\n      <button type=\"button\" class=\"asset-modal-close\" id=\"assetModalClose\" aria-label=\"Close\"><svg aria-hidden=\"true\" viewBox=\"0 0 16 16\"><path d=\"M4 4l8 8M12 4l-8 8\"/></svg></button>\n      <div class=\"asset-modal-header\">\n        <h2 id=\"assetModalTitle\">Digital Asset</h2>\n        <p id=\"assetModalLead\">Pick the address for the network you send on, then copy it or scan its QR code.</p>\n      </div>\n\n      <div class=\"wl\" id=\"assetWallets\"></div>\n    </div>\n  </div>";
  var holder = document.createElement('div');
  holder.innerHTML = modalHtml.replace(/src="images\//g, 'src="' + rootUrl.href + 'images/');
  while (holder.firstChild) document.body.appendChild(holder.firstChild);

  var qrPickerModal = document.getElementById('qrPickerModal');
  var qrModal = document.getElementById('qrModal');
  var makeQrModal = document.getElementById('makeQrModal');
  var assetModal = document.getElementById('assetModal');

  function anyModalOpen() {
    return qrPickerModal.classList.contains('active') ||
      qrModal.classList.contains('active') ||
      makeQrModal.classList.contains('active') ||
      assetModal.classList.contains('active');
  }

  function syncScroll() {
    document.body.style.overflow = anyModalOpen() ? 'hidden' : '';
  }

  function openQrPicker() {
    qrPickerModal.classList.add('active');
    syncScroll();
  }

  function closeQrPicker() {
    qrPickerModal.classList.remove('active');
    syncScroll();
  }

  function openKbankQrModal() {
    qrModal.classList.add('active');
    syncScroll();
  }

  function closeQrModal() {
    qrModal.classList.remove('active');
    syncScroll();
  }

  function openMakeQrModal() {
    makeQrModal.classList.add('active');
    syncScroll();
  }

  function closeMakeQrModal() {
    makeQrModal.classList.remove('active');
    syncScroll();
  }

  var assetReturnFocus = null;

  function openAssetModal() {
    if (assetModal.classList.contains('active')) return;
    assetReturnFocus = document.activeElement;
    assetModal.classList.add('active');
    syncScroll();
    assetModal.querySelector('.asset-modal').focus({ preventScroll: true });
  }

  function closeAssetModal() {
    if (!assetModal.classList.contains('active')) return;
    assetModal.classList.remove('active');
    syncScroll();
    if (location.hash === '#digital-asset' && history.replaceState) history.replaceState(null, '', location.pathname + location.search);
    if (assetReturnFocus && assetReturnFocus.focus) assetReturnFocus.focus({ preventScroll: true });
  }

  function onBackdrop(overlay, close) {
    overlay.addEventListener('click', function (event) {
      if (event.target === overlay) close();
    });
  }

  document.getElementById('navQrLink').addEventListener('click', function (event) {
    event.preventDefault();
    openQrPicker();
  });
  document.getElementById('navAssetLink').addEventListener('click', function (event) {
    event.preventDefault();
    openAssetModal();
  });

  document.addEventListener('click', function (event) {
    if (!(event.target instanceof Element)) return;
    if (event.target.closest('#qrServiceItem')) openQrPicker();
    else if (event.target.closest('#assetServiceItem')) openAssetModal();
  });

  document.getElementById('qrPickerClose').addEventListener('click', closeQrPicker);
  document.getElementById('qrPickKbank').addEventListener('click', function () {
    closeQrPicker();
    openKbankQrModal();
  });
  document.getElementById('qrPickMake').addEventListener('click', function () {
    closeQrPicker();
    openMakeQrModal();
  });
  document.getElementById('qrModalClose').addEventListener('click', closeQrModal);
  document.getElementById('makeQrModalClose').addEventListener('click', closeMakeQrModal);
  document.getElementById('assetModalClose').addEventListener('click', closeAssetModal);
  onBackdrop(qrPickerModal, closeQrPicker);
  onBackdrop(qrModal, closeQrModal);
  onBackdrop(makeQrModal, closeMakeQrModal);
  onBackdrop(assetModal, closeAssetModal);

  function copyText(btn) {
    var text = btn.getAttribute('data-copy');
    navigator.clipboard.writeText(text).then(function () {
      btn.textContent = 'Copied!';
      btn.classList.add('copied');
      setTimeout(function () {
        btn.textContent = 'Copy';
        btn.classList.remove('copied');
      }, 1500);
    }).catch(function () {
      btn.textContent = 'Error';
      setTimeout(function () { btn.textContent = 'Copy'; }, 1500);
    });
  }

  document.getElementById('qrCopyBtn').addEventListener('click', function () {
    copyText(this);
  });
  document.getElementById('makeQrCopyBtn').addEventListener('click', function () {
    copyText(this);
  });
  /* ---------- Digital Asset: addresses come from wallets.json (wallets.js renders them) ---------- */
  var assetWallets = document.getElementById('assetWallets');
  function mountWallets() {
    if (window.BoombibuWallets) window.BoombibuWallets.mount(assetWallets, { base: rootUrl.href, idPrefix: 'sn-' });
  }
  if (window.BoombibuWallets) mountWallets();
  else {
    var walletsScript = document.createElement('script');
    walletsScript.src = href('wallets.js');
    walletsScript.onload = mountWallets;
    walletsScript.onerror = function () {
      assetWallets.innerHTML = '<p class="wl-status">Couldn\'t load the wallet addresses.</p>';
    };
    document.head.appendChild(walletsScript);
  }

  /* Keep Tab inside the open dialog. */
  assetModal.addEventListener('keydown', function (event) {
    if (event.key !== 'Tab') return;
    var items = Array.prototype.filter.call(assetModal.querySelectorAll('button'), function (b) { return b.offsetParent !== null; });
    var first = items[0], last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });

  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape') return;
    if (assetModal.classList.contains('active')) closeAssetModal();
    else if (makeQrModal.classList.contains('active')) closeMakeQrModal();
    else if (qrModal.classList.contains('active')) closeQrModal();
    else if (qrPickerModal.classList.contains('active')) closeQrPicker();
    else setNavOpen(false);
  });

  function openFromHash() {
    if (location.hash === '#digital-asset') openAssetModal();
    else if (location.hash === '#qr') openQrPicker();
  }

  openFromHash();
  window.addEventListener('hashchange', openFromHash);
})();
