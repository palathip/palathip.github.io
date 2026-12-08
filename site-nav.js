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

  var modalHtml = "<!-- QR Payment: \u0e40\u0e25\u0e37\u0e2d\u0e01\u0e0a\u0e48\u0e2d\u0e07\u0e17\u0e32\u0e07 -->\n  <div class=\"qr-modal-overlay\" id=\"qrPickerModal\">\n    <div class=\"qr-picker-modal\">\n      <button type=\"button\" class=\"qr-modal-close\" id=\"qrPickerClose\" aria-label=\"\u0e1b\u0e34\u0e14\">\u00d7</button>\n      <div class=\"qr-modal-header\">\n        <h2>QR Payment</h2>\n        <p>\u0e40\u0e25\u0e37\u0e2d\u0e01\u0e0a\u0e48\u0e2d\u0e07\u0e17\u0e32\u0e07\u0e23\u0e31\u0e1a\u0e40\u0e07\u0e34\u0e19</p>\n      </div>\n      <div class=\"qr-picker-grid\">\n        <button type=\"button\" class=\"qr-picker-btn\" id=\"qrPickKbank\" aria-label=\"KBANK \u2014 Thai QR \u0e01\u0e2a\u0e34\u0e01\u0e23\u0e44\u0e17\u0e22\">\n          <img src=\"images/kbank-logo.png\" alt=\"\" class=\"qr-picker-icon\" width=\"64\" height=\"64\" decoding=\"async\">\n          <span class=\"qr-picker-label qr-picker-label--kbank\">KBANK</span>\n        </button>\n        <button type=\"button\" class=\"qr-picker-btn\" id=\"qrPickMake\" aria-label=\"MAKE by KBANK\">\n          <img src=\"images/make-by-kbank-logo.png\" alt=\"\" class=\"qr-picker-icon qr-picker-icon--make\" width=\"64\" height=\"64\" decoding=\"async\">\n          <span class=\"qr-picker-label qr-picker-label--make\">MAKE</span>\n        </button>\n      </div>\n    </div>\n  </div>\n\n  <!-- QR Payment Modal (KBANK) -->\n  <div class=\"qr-modal-overlay\" id=\"qrModal\">\n    <div class=\"qr-modal\">\n      <button type=\"button\" class=\"qr-modal-close\" id=\"qrModalClose\" aria-label=\"\u0e1b\u0e34\u0e14\">\u00d7</button>\n      <div class=\"qr-modal-header\">\n        <h2>Thai QR Payment</h2>\n        <p>\u0e2a\u0e41\u0e01\u0e19 QR \u0e40\u0e1e\u0e37\u0e48\u0e2d\u0e42\u0e2d\u0e19\u0e40\u0e07\u0e34\u0e19</p>\n        <span class=\"qr-channel-badge\">KBANK</span>\n      </div>\n      <img src=\"images/qr-payment.png\" alt=\"QR Payment - \u0e19\u0e32\u0e22 \u0e1e\u0e25\u0e32\u0e18\u0e34\u0e1b \u0e27\u0e38\u0e12\u0e34\u0e1b\u0e23\u0e30\u0e22\u0e39\u0e23\" class=\"qr-modal-image\">\n      <div class=\"qr-modal-info\">\n        <div class=\"qr-modal-info-item\">\n          <span class=\"qr-modal-info-label\">\u0e0a\u0e37\u0e48\u0e2d</span>\n          <span class=\"qr-modal-info-value\">\u0e19\u0e32\u0e22 \u0e1e\u0e25\u0e32\u0e18\u0e34\u0e1b \u0e27\u0e38\u0e12\u0e34\u0e1b\u0e23\u0e30\u0e22\u0e39\u0e23</span>\n        </div>\n        <div class=\"qr-modal-info-item\">\n          <span class=\"qr-modal-info-label\">\u0e1a\u0e31\u0e0d\u0e0a\u0e35</span>\n          <div class=\"qr-modal-account-row\">\n            <span class=\"account-num\">517-2-15834-1</span>\n            <button type=\"button\" class=\"qr-copy-btn\" id=\"qrCopyBtn\" data-copy=\"517-2-15834-1\">Copy</button>\n          </div>\n        </div>\n        <div class=\"qr-modal-info-item\">\n          <span class=\"qr-modal-info-label\">\u0e18\u0e19\u0e32\u0e04\u0e32\u0e23</span>\n          <span class=\"qr-modal-info-value qr-bank-value\"><img src=\"images/kbank-logo.png\" alt=\"\" class=\"qr-bank-icon\" onerror=\"this.style.display='none'\">\u0e01\u0e2a\u0e34\u0e01\u0e23\u0e44\u0e17\u0e22</span>\n        </div>\n        <div class=\"qr-modal-info-footer\">\u2713 \u0e23\u0e31\u0e1a\u0e40\u0e07\u0e34\u0e19\u0e44\u0e14\u0e49\u0e08\u0e32\u0e01\u0e17\u0e38\u0e01\u0e18\u0e19\u0e32\u0e04\u0e32\u0e23</div>\n      </div>\n    </div>\n  </div>\n\n  <!-- QR Payment Modal (MAKE) \u2014 \u0e42\u0e04\u0e23\u0e07\u0e2a\u0e23\u0e49\u0e32\u0e07\u0e40\u0e14\u0e35\u0e22\u0e27\u0e01\u0e31\u0e1a KBANK -->\n  <div class=\"qr-modal-overlay\" id=\"makeQrModal\">\n    <div class=\"qr-modal\">\n      <button type=\"button\" class=\"qr-modal-close\" id=\"makeQrModalClose\" aria-label=\"\u0e1b\u0e34\u0e14\">\u00d7</button>\n      <div class=\"qr-modal-header\">\n        <h2>Thai QR Payment</h2>\n        <p>\u0e2a\u0e41\u0e01\u0e19 QR \u0e40\u0e1e\u0e37\u0e48\u0e2d\u0e42\u0e2d\u0e19\u0e40\u0e07\u0e34\u0e19</p>\n        <span class=\"qr-channel-badge qr-channel-badge-make\">MAKE</span>\n      </div>\n      <img src=\"images/qr-payment-make.png\" alt=\"QR Payment MAKE \u2014 \u0e19\u0e32\u0e22 \u0e1e\u0e25\u0e32\u0e18\u0e34\u0e1b \u0e27\u0e38\u0e12\u0e34\u0e1b\u0e23\u0e30\u0e22\u0e39\u0e23\" class=\"qr-modal-image\">\n      <div class=\"qr-modal-info\">\n        <div class=\"qr-modal-info-item\">\n          <span class=\"qr-modal-info-label\">\u0e0a\u0e37\u0e48\u0e2d</span>\n          <span class=\"qr-modal-info-value\">\u0e19\u0e32\u0e22 \u0e1e\u0e25\u0e32\u0e18\u0e34\u0e1b \u0e27\u0e38\u0e12\u0e34\u0e1b\u0e23\u0e30\u0e22\u0e39\u0e23</span>\n        </div>\n        <div class=\"qr-modal-info-item\">\n          <span class=\"qr-modal-info-label\">\u0e1a\u0e31\u0e0d\u0e0a\u0e35</span>\n          <div class=\"qr-modal-account-row\">\n            <span class=\"account-num\">093-1-36473-1</span>\n            <button type=\"button\" class=\"qr-copy-btn\" id=\"makeQrCopyBtn\" data-copy=\"093-1-36473-1\">Copy</button>\n          </div>\n        </div>\n        <div class=\"qr-modal-info-item\">\n          <span class=\"qr-modal-info-label\">\u0e0a\u0e48\u0e2d\u0e07\u0e17\u0e32\u0e07</span>\n          <span class=\"qr-modal-info-value qr-bank-value\"><img src=\"images/make-by-kbank-logo.png\" alt=\"\" class=\"qr-bank-icon qr-bank-icon--rounded\" onerror=\"this.style.display='none'\">MAKE by KBANK</span>\n        </div>\n        <div class=\"qr-modal-info-footer\">\u2713 \u0e23\u0e31\u0e1a\u0e40\u0e07\u0e34\u0e19\u0e44\u0e14\u0e49\u0e08\u0e32\u0e01\u0e17\u0e38\u0e01\u0e18\u0e19\u0e32\u0e04\u0e32\u0e23</div>\n      </div>\n    </div>\n  </div>\n\n  <!-- Digital Asset Modal -->\n  <div class=\"asset-modal-overlay\" id=\"assetModal\">\n    <div class=\"asset-modal\" tabindex=\"-1\" role=\"dialog\" aria-modal=\"true\" aria-labelledby=\"assetModalTitle\" aria-describedby=\"assetModalLead\">\n      <button type=\"button\" class=\"asset-modal-close\" id=\"assetModalClose\" aria-label=\"Close\"><svg aria-hidden=\"true\" viewBox=\"0 0 16 16\"><path d=\"M4 4l8 8M12 4l-8 8\"/></svg></button>\n      <div class=\"asset-modal-header\">\n        <h2 id=\"assetModalTitle\">Digital Asset</h2>\n        <p id=\"assetModalLead\">Pick the address for the network you send on, then copy it or scan its QR code.</p>\n      </div>\n\n      <section class=\"asset-section\" aria-labelledby=\"sn-ag-binance\">\n        <h3 class=\"asset-section-title\" id=\"sn-ag-binance\"><img class=\"asset-section-icon\" src=\"images/crypto/bnb.svg\" alt=\"\" width=\"24\" height=\"24\">Binance</h3>\n        <ul class=\"addr-list\" role=\"list\">\n          <li class=\"addr\" data-net=\"evm\">\n            <div class=\"addr-main\">\n              <p class=\"net-chip\"><img src=\"images/crypto/bnb.svg\" alt=\"\" width=\"16\" height=\"16\">EVM<sup aria-hidden=\"true\">*</sup></p>\n              <p class=\"asset-address\" id=\"sn-addr-binance-evm\" data-chunk>0xf89b20d9cb6f733dcb1b97589dbf1390a3ae5177</p>\n            </div>\n            <div class=\"addr-actions\">\n              <button type=\"button\" class=\"addr-btn sn-copy\" data-copy=\"0xf89b20d9cb6f733dcb1b97589dbf1390a3ae5177\" aria-describedby=\"sn-addr-binance-evm\"><svg aria-hidden=\"true\" viewBox=\"0 0 16 16\"><path class=\"ico-copy\" d=\"M5.5 5.5V3a1.2 1.2 0 0 1 1.2-1.2H13A1.2 1.2 0 0 1 14.2 3v6.3a1.2 1.2 0 0 1-1.2 1.2h-2.5M3 5.5h6.3a1.2 1.2 0 0 1 1.2 1.2V13a1.2 1.2 0 0 1-1.2 1.2H3A1.2 1.2 0 0 1 1.8 13V6.7A1.2 1.2 0 0 1 3 5.5z\"/><path class=\"ico-check\" d=\"M3.5 8.4l2.9 2.9 6.1-6.6\"/></svg><span class=\"copy-label\">Copy</span></button>\n              <button type=\"button\" class=\"addr-btn\" data-addr-qr=\"0xf89b20d9cb6f733dcb1b97589dbf1390a3ae5177\" aria-expanded=\"false\" aria-controls=\"sn-qr-binance-evm\" aria-describedby=\"sn-addr-binance-evm\"><svg aria-hidden=\"true\" viewBox=\"0 0 16 16\"><path d=\"M2 2h4.5v4.5H2zM9.5 2H14v4.5H9.5zM2 9.5h4.5V14H2zM9.5 9.5h2v2h-2zM12 12h2v2h-2zM12 9.5h2M9.5 12.5V14\"/></svg><span>QR</span></button>\n            </div>\n            <div class=\"addr-qr\" id=\"sn-qr-binance-evm\" hidden>\n              <div class=\"addr-qr-code\" role=\"img\" aria-label=\"QR code for the Binance EVM address\"></div>\n              <p class=\"addr-qr-note\">Send only on an EVM network listed below. Other networks can lose the funds.</p>\n            </div>\n          </li>\n        </ul>\n      </section>\n\n      <section class=\"asset-section\" aria-labelledby=\"sn-ag-wos\">\n        <h3 class=\"asset-section-title\" id=\"sn-ag-wos\"><img class=\"asset-section-icon\" src=\"images/walletofsatoshi-icon.png\" alt=\"\" width=\"24\" height=\"24\">Wallet of Satoshi</h3>\n        <ul class=\"addr-list\" role=\"list\">\n          <li class=\"addr\" data-net=\"lightning\">\n            <div class=\"addr-main\">\n              <p class=\"net-chip\"><img src=\"images/lightning-icon.png\" alt=\"\" width=\"16\" height=\"16\">BTC Lightning</p>\n              <p class=\"asset-address\" id=\"sn-addr-lightning\">boombibu@walletofsatoshi.com</p>\n            </div>\n            <div class=\"addr-actions\">\n              <button type=\"button\" class=\"addr-btn sn-copy\" data-copy=\"boombibu@walletofsatoshi.com\" aria-describedby=\"sn-addr-lightning\"><svg aria-hidden=\"true\" viewBox=\"0 0 16 16\"><path class=\"ico-copy\" d=\"M5.5 5.5V3a1.2 1.2 0 0 1 1.2-1.2H13A1.2 1.2 0 0 1 14.2 3v6.3a1.2 1.2 0 0 1-1.2 1.2h-2.5M3 5.5h6.3a1.2 1.2 0 0 1 1.2 1.2V13a1.2 1.2 0 0 1-1.2 1.2H3A1.2 1.2 0 0 1 1.8 13V6.7A1.2 1.2 0 0 1 3 5.5z\"/><path class=\"ico-check\" d=\"M3.5 8.4l2.9 2.9 6.1-6.6\"/></svg><span class=\"copy-label\">Copy</span></button>\n              <button type=\"button\" class=\"addr-btn\" data-addr-qr=\"lightning:boombibu@walletofsatoshi.com\" aria-expanded=\"false\" aria-controls=\"sn-qr-lightning\" aria-describedby=\"sn-addr-lightning\"><svg aria-hidden=\"true\" viewBox=\"0 0 16 16\"><path d=\"M2 2h4.5v4.5H2zM9.5 2H14v4.5H9.5zM2 9.5h4.5V14H2zM9.5 9.5h2v2h-2zM12 12h2v2h-2zM12 9.5h2M9.5 12.5V14\"/></svg><span>QR</span></button>\n            </div>\n            <div class=\"addr-qr\" id=\"sn-qr-lightning\" hidden>\n              <div class=\"addr-qr-code\" role=\"img\" aria-label=\"QR code for the BTC Lightning address\"></div>\n              <p class=\"addr-qr-note\">Lightning only. Not for on-chain BTC.</p>\n            </div>\n          </li>\n        </ul>\n      </section>\n\n      <section class=\"asset-section\" aria-labelledby=\"sn-ag-my\">\n        <h3 class=\"asset-section-title\" id=\"sn-ag-my\"><svg class=\"asset-section-icon\" aria-hidden=\"true\" viewBox=\"0 0 24 24\"><rect x=\"2.5\" y=\"5\" width=\"19\" height=\"15\" rx=\"3.2\" fill=\"#E8E8ED\"/><path d=\"M5 5l10.6-2.4a1.6 1.6 0 0 1 1.9 1.2L17.8 5\" fill=\"none\" stroke=\"#E8E8ED\" stroke-width=\"1.6\" stroke-linejoin=\"round\"/><rect x=\"14\" y=\"10\" width=\"7.5\" height=\"5\" rx=\"1.6\" fill=\"#F5A623\"/><circle cx=\"16.6\" cy=\"12.5\" r=\"1\" fill=\"#1A1A1A\"/></svg>My Wallet</h3>\n        <ul class=\"addr-list\" role=\"list\">\n          <li class=\"addr\" data-net=\"btc\">\n            <div class=\"addr-main\">\n              <p class=\"net-chip\"><img src=\"images/crypto/btc.svg\" alt=\"\" width=\"16\" height=\"16\">BTC on-chain</p>\n              <p class=\"asset-address\" id=\"sn-addr-btc\" data-chunk>bc1qh4z460g6nsh630s9wyfh8zlweuykc5f97rtrr2</p>\n            </div>\n            <div class=\"addr-actions\">\n              <button type=\"button\" class=\"addr-btn sn-copy\" data-copy=\"bc1qh4z460g6nsh630s9wyfh8zlweuykc5f97rtrr2\" aria-describedby=\"sn-addr-btc\"><svg aria-hidden=\"true\" viewBox=\"0 0 16 16\"><path class=\"ico-copy\" d=\"M5.5 5.5V3a1.2 1.2 0 0 1 1.2-1.2H13A1.2 1.2 0 0 1 14.2 3v6.3a1.2 1.2 0 0 1-1.2 1.2h-2.5M3 5.5h6.3a1.2 1.2 0 0 1 1.2 1.2V13a1.2 1.2 0 0 1-1.2 1.2H3A1.2 1.2 0 0 1 1.8 13V6.7A1.2 1.2 0 0 1 3 5.5z\"/><path class=\"ico-check\" d=\"M3.5 8.4l2.9 2.9 6.1-6.6\"/></svg><span class=\"copy-label\">Copy</span></button>\n              <button type=\"button\" class=\"addr-btn\" data-addr-qr=\"bitcoin:bc1qh4z460g6nsh630s9wyfh8zlweuykc5f97rtrr2\" aria-expanded=\"false\" aria-controls=\"sn-qr-btc\" aria-describedby=\"sn-addr-btc\"><svg aria-hidden=\"true\" viewBox=\"0 0 16 16\"><path d=\"M2 2h4.5v4.5H2zM9.5 2H14v4.5H9.5zM2 9.5h4.5V14H2zM9.5 9.5h2v2h-2zM12 12h2v2h-2zM12 9.5h2M9.5 12.5V14\"/></svg><span>QR</span></button>\n            </div>\n            <div class=\"addr-qr\" id=\"sn-qr-btc\" hidden>\n              <div class=\"addr-qr-code\" role=\"img\" aria-label=\"QR code for the BTC on-chain address\"></div>\n              <p class=\"addr-qr-note\">Bitcoin network only.</p>\n            </div>\n          </li>\n          <li class=\"addr\" data-net=\"evm\">\n            <div class=\"addr-main\">\n              <p class=\"net-chip\"><img src=\"images/crypto/eth.svg\" alt=\"\" width=\"16\" height=\"16\">EVM<sup aria-hidden=\"true\">*</sup></p>\n              <p class=\"asset-address\" id=\"sn-addr-evm\" data-chunk>0x37cFA9f9fd9D5031492C3D1B87379206ffA4838F</p>\n            </div>\n            <div class=\"addr-actions\">\n              <button type=\"button\" class=\"addr-btn sn-copy\" data-copy=\"0x37cFA9f9fd9D5031492C3D1B87379206ffA4838F\" aria-describedby=\"sn-addr-evm\"><svg aria-hidden=\"true\" viewBox=\"0 0 16 16\"><path class=\"ico-copy\" d=\"M5.5 5.5V3a1.2 1.2 0 0 1 1.2-1.2H13A1.2 1.2 0 0 1 14.2 3v6.3a1.2 1.2 0 0 1-1.2 1.2h-2.5M3 5.5h6.3a1.2 1.2 0 0 1 1.2 1.2V13a1.2 1.2 0 0 1-1.2 1.2H3A1.2 1.2 0 0 1 1.8 13V6.7A1.2 1.2 0 0 1 3 5.5z\"/><path class=\"ico-check\" d=\"M3.5 8.4l2.9 2.9 6.1-6.6\"/></svg><span class=\"copy-label\">Copy</span></button>\n              <button type=\"button\" class=\"addr-btn\" data-addr-qr=\"0x37cFA9f9fd9D5031492C3D1B87379206ffA4838F\" aria-expanded=\"false\" aria-controls=\"sn-qr-evm\" aria-describedby=\"sn-addr-evm\"><svg aria-hidden=\"true\" viewBox=\"0 0 16 16\"><path d=\"M2 2h4.5v4.5H2zM9.5 2H14v4.5H9.5zM2 9.5h4.5V14H2zM9.5 9.5h2v2h-2zM12 12h2v2h-2zM12 9.5h2M9.5 12.5V14\"/></svg><span>QR</span></button>\n            </div>\n            <div class=\"addr-qr\" id=\"sn-qr-evm\" hidden>\n              <div class=\"addr-qr-code\" role=\"img\" aria-label=\"QR code for my EVM address\"></div>\n              <p class=\"addr-qr-note\">Send only on an EVM network listed below. Other networks can lose the funds.</p>\n            </div>\n          </li>\n        </ul>\n      </section>\n\n      <section class=\"asset-modal-footer\" aria-labelledby=\"sn-evm-nets\">\n        <h3 id=\"sn-evm-nets\"><sup aria-hidden=\"true\">*</sup>EVM addresses work on these networks and tokens</h3>\n        <ul class=\"asset-desc-coins\" role=\"list\">\n          <li><img src=\"images/crypto/eth.svg\" alt=\"\" width=\"18\" height=\"18\">Ethereum</li>\n          <li><img src=\"images/crypto/etc.svg\" alt=\"\" width=\"18\" height=\"18\">ETC</li>\n          <li><img src=\"images/crypto/bnb.svg\" alt=\"\" width=\"18\" height=\"18\">BNB</li>\n          <li><img src=\"https://static.oklink.com/cdn/assets/imgs/243/230501A8E74482AB.png\" alt=\"\" width=\"18\" height=\"18\" onerror=\"this.remove()\">X Layer</li>\n          <li><img src=\"images/crypto/usdt.svg\" alt=\"\" width=\"18\" height=\"18\">USDT</li>\n          <li><img src=\"images/crypto/usdc.svg\" alt=\"\" width=\"18\" height=\"18\">USDC</li>\n          <li><img src=\"images/crypto/matic.svg\" alt=\"\" width=\"18\" height=\"18\">POL</li>\n          <li><img src=\"images/crypto/dai.svg\" alt=\"\" width=\"18\" height=\"18\">DAI</li>\n          <li><img src=\"images/crypto/avax.svg\" alt=\"\" width=\"18\" height=\"18\">AVAX</li>\n          <li><img src=\"images/crypto/base.svg\" alt=\"\" width=\"18\" height=\"18\">Base</li>\n          <li><img src=\"images/crypto/arbitrum.svg\" alt=\"\" width=\"18\" height=\"18\">Arbitrum</li>\n          <li><img src=\"images/crypto/optimism.svg\" alt=\"\" width=\"18\" height=\"18\">OP</li>\n          <li><img src=\"images/crypto/uni.svg\" alt=\"\" width=\"18\" height=\"18\">Uniswap</li>\n        </ul>\n      </section>\n    </div>\n  </div>";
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
  /* ---------- Digital Asset: address groups, Copy and QR ----------
     Addresses show in groups of four from the end, prefix (0x, bc1) apart and the first and last
     groups in bold. The spans add no characters, so copying the text still gives the address. */
  Array.prototype.forEach.call(assetModal.querySelectorAll('[data-chunk]'), function (el) {
    var addr = el.textContent.trim();
    var prefix = (/^(0x|bc1|tb1)/i.exec(addr) || [''])[0];
    var rest = addr.slice(prefix.length);
    var parts = [];
    for (var end = rest.length; end > 0; end -= 4) parts.unshift(rest.slice(Math.max(0, end - 4), end));
    if (prefix) parts.unshift(prefix);
    el.textContent = '';
    parts.forEach(function (part, i) {
      var span = document.createElement('span');
      var key = i === parts.length - 1 || i === (prefix ? 1 : 0);
      span.className = 'chunk' + (key ? ' chunk-key' : '') + (prefix && i === 0 ? ' chunk-prefix' : '');
      span.textContent = part;
      if (i) el.appendChild(document.createElement('wbr'));
      el.appendChild(span);
    });
  });

  function writeClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      assetModal.appendChild(area);
      area.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (_) { ok = false; }
      area.remove();
      if (ok) resolve(); else reject(new Error('copy failed'));
    });
  }

  var qrReady = null;
  function loadQr() {
    if (window.qrcode) return Promise.resolve();
    if (qrReady) return qrReady;
    qrReady = new Promise(function (resolve, reject) {
      var tag = document.createElement('script');
      tag.src = href('vendor/qrcode.min.js');
      tag.onload = resolve;
      tag.onerror = function () { qrReady = null; reject(new Error('qr')); };
      document.head.appendChild(tag);
    });
    return qrReady;
  }

  assetModal.addEventListener('click', function (event) {
    var copyBtn = event.target.closest('.sn-copy');
    if (copyBtn) {
      var label = copyBtn.querySelector('.copy-label');
      var done = function (ok) {
        label.textContent = ok ? 'Copied' : "Couldn't copy";
        copyBtn.classList.toggle('is-copied', ok);
        clearTimeout(copyBtn._timer);
        copyBtn._timer = setTimeout(function () {
          label.textContent = 'Copy';
          copyBtn.classList.remove('is-copied');
        }, 1500);
      };
      writeClipboard(copyBtn.getAttribute('data-copy')).then(function () { done(true); }, function () { done(false); });
      return;
    }
    var qrBtn = event.target.closest('[data-addr-qr]');
    if (!qrBtn) return;
    var panel = document.getElementById(qrBtn.getAttribute('aria-controls'));
    var show = panel.hidden;
    panel.hidden = !show;
    qrBtn.setAttribute('aria-expanded', String(show));
    if (!show) return;
    var box = panel.querySelector('.addr-qr-code');
    if (!box.firstChild) {
      loadQr().then(function () {
        var qr = window.qrcode(0, 'M');
        qr.addData(qrBtn.getAttribute('data-addr-qr'));
        qr.make();
        box.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
      }).catch(function () { box.textContent = 'QR code unavailable'; });
    }
    panel.scrollIntoView({ block: 'nearest', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });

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
