/* QR Payment channels, rendered from payments.json (the only copy of the account details).
   Used by the desktop QR Payment window (index.html) and the Classic QR Payment modal
   (site-nav.js). Each page styles the same markup: v2/desktop.css (light), site-nav.css (dark).

   The Thai QR is not a stored picture: it is built here from each channel's PromptPay ID
   (EMVCo merchant-presented QR, PromptPay AID) and drawn with the slip's look onto a canvas,
   which then becomes the panel's <img>. With an amount the QR turns dynamic and carries it,
   so the payer's bank app fills it in.

   BoombibuPayments.mount(container, opts) -> Promise
     base        site root URL, ending in "/". Images, the JSON and the QR library load from it.
     idPrefix    keeps element ids unique when two copies are on one page.
     channel     channel id to show first; otherwise the last one picked, then the first.
     amount      amount to start with, e.g. "500" (from a #qr/kbank?amount=500 link).
     onZoom      function (img, button). When set, the QR opens it.
     onPaint     function (). Called after the slips are redrawn (the <img> src changed).
   BoombibuPayments.select(container, channelId, focusTab)
   BoombibuPayments.setAmount(container, amount)
   BoombibuPayments.images(container) -> the QR <img> of every channel, in order.
   BoombibuPayments.save(url, filename, label) -> Promise of "saved" | "shared" | "cancelled" | "opened"
   BoombibuPayments.parseHash(hash) -> { channel, amount } for #qr, #qr/kbank, #qr/kbank?amount=500
   BoombibuPayments.payload(promptpayId, amount) / parseAmount(text) -> the pure parts, for tests.

   One channel shows at a time behind a tab list. On a touch screen, Save goes through the share
   sheet, which has "Save Image": the bank app's scanner picks the slip from Photos. */
(function () {
  if (window.BoombibuPayments) return;

  var STORE_KEY = 'qr-channel';
  var MAX_AMOUNT = 9999999.99;
  var dataReady = {};
  var libReady = {};

  var ICON_DOWNLOAD = '<path d="M8 2v8.2M4.8 7.2 8 10.4l3.2-3.2M2.8 11.2v1.5a1 1 0 0 0 1 1h8.4a1 1 0 0 0 1-1v-1.5"/>';
  var ICON_LINK = '<path d="M6.6 9.4a2.6 2.6 0 0 0 3.7 0l2.2-2.2a2.6 2.6 0 0 0-3.7-3.7l-.9.9M9.4 6.6a2.6 2.6 0 0 0-3.7 0L3.5 8.8a2.6 2.6 0 0 0 3.7 3.7l.9-.9"/>';

  /* ---------- Thai QR payload (pure) ---------- */

  function tlv(id, value) {
    return id + (value.length < 10 ? '0' : '') + value.length + value;
  }

  function crc16(text) {
    var crc = 0xFFFF;
    for (var i = 0; i < text.length; i++) {
      crc ^= text.charCodeAt(i) << 8;
      for (var j = 0; j < 8; j++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF;
    }
    return ('000' + crc.toString(16).toUpperCase()).slice(-4);
  }

  /* Tag 29 sub-tag 03 is the ID the bank printed on the slip as its reference number.
     No amount: static QR (01=11), the payer types the amount. With one: dynamic (01=12) plus tag 54. */
  function payload(promptpayId, amount) {
    var body = tlv('00', '01') +
      tlv('01', amount ? '12' : '11') +
      tlv('29', tlv('00', 'A000000677010111') + tlv('03', String(promptpayId))) +
      tlv('53', '764') +
      (amount ? tlv('54', amount) : '') +
      tlv('58', 'TH') +
      '6304';
    return body + crc16(body);
  }

  /* What the amount field keeps while someone types or pastes: digits and one dot, nothing else.
     "฿1,250.5x" -> "1250.5", "007" -> "7", ".5" -> "0.5". `over` is true when the text has more
     than 7 digits before the dot or 2 after it (above 9,999,999.99): the field then refuses it. */
  function cleanAmount(text) {
    var s = String(text == null ? '' : text).replace(/[^\d.]/g, '');
    var dot = s.indexOf('.');
    if (dot >= 0) s = s.slice(0, dot + 1) + s.slice(dot + 1).replace(/\./g, '');
    var parts = s.split('.');
    var whole = parts[0].replace(/^0+(?=\d)/, '');
    if (parts.length > 1 && whole === '') whole = '0';
    var fraction = parts.length > 1 ? parts[1] : null;
    return {
      text: fraction === null ? whole : whole + '.' + fraction,
      over: whole.length > 7 || (fraction !== null && fraction.length > 2)
    };
  }

  /* Accepts "1,250.5", "฿500", " 300 ". Returns { ok, value } with value "" (no amount) or "1250.50". */
  function parseAmount(text) {
    var raw = String(text == null ? '' : text).replace(/[\s,฿]/g, '');
    if (!raw) return { ok: true, value: '' };
    if (!/^\d+(\.\d{0,2})?$/.test(raw) && !/^\.\d{1,2}$/.test(raw)) {
      return { ok: false, message: /\.\d{3,}$/.test(raw) ? 'ใส่ทศนิยมได้ไม่เกิน 2 ตำแหน่ง' : 'ใส่เป็นตัวเลข เช่น 500 หรือ 1,250.50' };
    }
    var n = Number(raw);
    if (!(n > 0)) return { ok: false, message: 'ยอดต้องมากกว่า 0 บาท' };
    if (n > MAX_AMOUNT) return { ok: false, message: 'ยอดต้องไม่เกิน 9,999,999.99 บาท' };
    return { ok: true, value: n.toFixed(2) };
  }

  function parseHash(hash) {
    var m = /^#qr(?:\/([a-z]+))?\/?(?:\?(.*))?$/.exec(String(hash || ''));
    if (!m) return null;
    var amount = '';
    (m[2] || '').split('&').forEach(function (pair) {
      var kv = pair.split('=');
      if (kv[0] === 'amount') {
        try { amount = decodeURIComponent(kv[1] || ''); } catch (_) { amount = ''; }
      }
    });
    var parsed = parseAmount(amount);
    return { channel: m[1] || '', amount: parsed.ok ? parsed.value : '' };
  }

  /* 517-2-15834-1 -> xxx-x-x5834-x: the slip shows the four digits before the check digit. */
  function maskAccount(account) {
    var digits = account.replace(/\D/g, '').length;
    var seen = 0;
    return account.replace(/\d/g, function (d) {
      seen += 1;
      return seen > digits - 5 && seen < digits ? d : 'x';
    });
  }

  function money(value) {
    var parts = Number(value).toFixed(2).split('.');
    return parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '.' + parts[1];
  }

  /* ---------- Loading ---------- */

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

  function loadImage(src) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.decoding = 'async';
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('image ' + src)); };
      img.src = src;
    });
  }

  /* The QR library and the slip's artwork, loaded once per site root. */
  function loadArt(base) {
    if (!libReady[base]) {
      var lib = window.qrcode ? Promise.resolve() : new Promise(function (resolve, reject) {
        var tag = document.createElement('script');
        tag.src = base + 'vendor/qrcode.min.js';
        tag.onload = resolve;
        tag.onerror = reject;
        document.head.appendChild(tag);
      });
      var fonts = document.fonts && document.fonts.ready ? document.fonts.ready.catch(function () {}) : Promise.resolve();
      libReady[base] = Promise.all([
        lib,
        loadImage(base + 'images/thai-qr-header.png'),
        loadImage(base + 'images/promptpay.png'),
        loadImage(base + 'images/thai-qr-mark.png'),
        fonts
      ]).then(function (r) { return { header: r[1], badge: r[2], mark: r[3] }; });
      libReady[base].catch(function () { delete libReady[base]; });
    }
    return libReady[base];
  }

  function stored() {
    try { return window.localStorage.getItem(STORE_KEY) || ''; } catch (_) { return ''; }
  }

  /* ---------- The slip, drawn ---------- */

  var CARD_W = 330;
  var CARD_H = 476;
  var SCALE = 3;
  var FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans Thai", "Sukhumvit Set", Thonburi, "Leelawadee UI", Tahoma, sans-serif';

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawCard(art, holder, channel, amount) {
    var canvas = document.createElement('canvas');
    canvas.width = CARD_W * SCALE;
    canvas.height = CARD_H * SCALE;
    var ctx = canvas.getContext('2d');
    ctx.scale(SCALE, SCALE);

    /* Square corners: the page rounds the <img> with CSS at whatever size it shows (window,
       lightbox, Classic modal). A curve baked in here grows with the image and leaves the CSS
       background showing in the corners. */
    ctx.save();
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, CARD_W, CARD_H);

    var headH = CARD_W * art.header.naturalHeight / art.header.naturalWidth;
    ctx.drawImage(art.header, 0, 0, CARD_W, headH);
    var badgeW = 74;
    var badgeH = badgeW * art.badge.naturalHeight / art.badge.naturalWidth;
    ctx.drawImage(art.badge, (CARD_W - badgeW) / 2, headH + 12, badgeW, badgeH);

    /* QR modules on whole device pixels so scanners and the lightbox see sharp edges. */
    var qr = window.qrcode(0, 'Q');
    qr.addData(payload(channel.promptpay, amount));
    qr.make();
    var n = qr.getModuleCount();
    var box = 196 * SCALE;
    var cell = Math.floor(box / n);
    var size = cell * n;
    var qrTop = headH + badgeH + 22;
    var ox = Math.round((CARD_W * SCALE - size) / 2);
    var oy = Math.round(qrTop * SCALE + (box - size) / 2);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#000';
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) if (qr.isDark(r, c)) ctx.fillRect(ox + c * cell, oy + r * cell, cell, cell);
    }
    ctx.restore();
    var markW = 38;
    var markH = markW * art.mark.naturalHeight / art.mark.naturalWidth;
    ctx.drawImage(art.mark, (CARD_W - markW) / 2, qrTop + (196 - markH) / 2, markW, markH);

    var y = qrTop + 196 + 14;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (amount) {
      var label = 'ยอดโอน';
      var value = '฿' + money(amount);
      ctx.font = '600 12px ' + FONT;
      var labelW = ctx.measureText(label).width;
      ctx.font = '700 22px ' + FONT;
      var valueW = ctx.measureText(value).width;
      var pillW = labelW + valueW + 40;
      roundRect(ctx, (CARD_W - pillW) / 2, y, pillW, 36, 18);
      ctx.fillStyle = '#eaf6f2';
      ctx.fill();
      ctx.textAlign = 'left';
      var x = (CARD_W - pillW) / 2 + 16;
      ctx.font = '600 12px ' + FONT;
      ctx.fillStyle = '#3c8a7a';
      ctx.fillText(label, x, y + 19);
      ctx.font = '700 22px ' + FONT;
      ctx.fillStyle = '#0f6e5c';
      ctx.fillText(value, x + labelW + 8, y + 19);
      ctx.textAlign = 'center';
    } else {
      ctx.font = '500 16px ' + FONT;
      ctx.fillStyle = '#2bb39b';
      ctx.fillText('สแกน QR เพื่อโอนเข้าบัญชี', CARD_W / 2, y + 18);
    }

    y += 54;
    ctx.font = '400 15px ' + FONT;
    ctx.fillStyle = '#3a3a3a';
    ctx.fillText('ชื่อ: ' + holder, CARD_W / 2, y);
    ctx.font = '400 14px ' + FONT;
    ctx.fillStyle = '#5a5a5a';
    ctx.fillText('บัญชี: ' + maskAccount(channel.account), CARD_W / 2, y + 22);
    ctx.font = '400 11px ' + FONT;
    ctx.fillStyle = '#a3a3a3';
    ctx.fillText('เลขที่อ้างอิง: ' + channel.promptpay, CARD_W / 2, y + 42);

    ctx.fillStyle = '#1d9f52';
    ctx.fillRect(0, CARD_H - 34, CARD_W, 1.5);
    ctx.font = '400 11px ' + FONT;
    ctx.fillStyle = '#9a9a9a';
    ctx.fillText('Accepts all banks | รับเงินได้จากทุกธนาคาร', CARD_W / 2, CARD_H - 16);
    ctx.restore();
    return canvas;
  }

  function toBlob(canvas) {
    return new Promise(function (resolve) {
      if (canvas.toBlob) canvas.toBlob(resolve, 'image/png');
      else resolve(null);
    });
  }

  /* Stops a scheduled redraw and makes any draw already running drop its result. */
  function cancelPaint(state) {
    clearTimeout(state.timer);
    state.paintToken = (state.paintToken || 0) + 1;
  }

  /* Redraws every channel's slip for the current amount. A draw that was cancelled or overtaken
     while it ran is dropped, so the picture never lags behind the field. */
  function paint(container) {
    var state = container._pay;
    if (!state) return Promise.resolve();
    var token = (state.paintToken || 0) + 1;
    state.paintToken = token;
    var amount = state.amount;
    return Promise.all(state.data.channels.map(function (channel) {
      var canvas = drawCard(state.art, state.data.holder, channel, amount);
      return toBlob(canvas).then(function (blob) {
        return { channel: channel, url: blob ? URL.createObjectURL(blob) : canvas.toDataURL('image/png') };
      });
    })).then(function (results) {
      if (state.paintToken !== token || state.amount !== amount) {
        results.forEach(function (r) { if (r.url.indexOf('blob:') === 0) URL.revokeObjectURL(r.url); });
        return;
      }
      results.forEach(function (r) {
        var img = container.querySelector('.pay-qr[data-channel-id="' + r.channel.id + '"]');
        if (!img) return;
        var old = img.getAttribute('src');
        img.src = r.url;
        img.alt = 'Thai QR พร้อมเพย์ ' + r.channel.name + ' — ' + state.data.holder + (amount ? ' — ยอด ' + money(amount) + ' บาท' : ' — ไม่ระบุยอด');
        img.setAttribute('data-filename', 'qr-' + r.channel.id + (amount ? '-' + amount : '') + '.png');
        if (old && old.indexOf('blob:') === 0) setTimeout(function () { URL.revokeObjectURL(old); }, 4000);
      });
      container.classList.remove('is-stale');
      var frame = container.querySelectorAll('.pay-qr-frame');
      for (var i = 0; i < frame.length; i++) frame[i].removeAttribute('aria-busy');
      if (container._payOpts && container._payOpts.onPaint) container._payOpts.onPaint();
    });
  }

  /* ---------- Markup ---------- */

  function render(data, base, prefix, zoom) {
    var holder = esc(data.holder);
    var tabs = data.channels.map(function (c) {
      return '<button type="button" class="pay-tab" role="tab" id="' + prefix + 'tab-' + esc(c.id) + '" aria-controls="' + prefix + 'panel-' + esc(c.id) + '" aria-selected="false" tabindex="-1" data-channel="' + esc(c.id) + '">' +
        '<img src="' + esc(abs(base, c.logo)) + '" alt="" width="22" height="22" decoding="async">' +
        '<span class="pay-tab-name">' + esc(c.name) + '</span><span class="pay-tab-sub">' + esc(c.sub) + '</span></button>';
    }).join('');

    var presets = (data.amountPresets || []).map(function (v) {
      return '<button type="button" class="pay-chip" data-pay-preset="' + Number(v) + '">' + esc(Number(v).toLocaleString('en-US')) + '</button>';
    }).join('');

    var amount = '<div class="pay-amount">' +
      '<label class="pay-amount-label" for="' + prefix + 'amount">ยอดที่จะรับ <span>(ไม่ใส่ก็ได้)</span></label>' +
      '<div class="pay-amount-field">' +
        '<span class="pay-amount-cur" aria-hidden="true">฿</span>' +
        '<input class="pay-amount-input" id="' + prefix + 'amount" type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" placeholder="0.00" maxlength="12" aria-describedby="' + prefix + 'amount-hint">' +
        '<button type="button" class="pay-amount-clear" data-pay-clear aria-label="ล้างยอด" hidden>' +
          '<svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/></svg></button>' +
      '</div>' +
      (presets ? '<div class="pay-chips" role="group" aria-label="ยอดที่ใช้บ่อย">' + presets + '</div>' : '') +
      '<p class="pay-amount-hint" id="' + prefix + 'amount-hint"></p>' +
    '</div>';

    var panels = data.channels.map(function (c) {
      var id = prefix + 'panel-' + esc(c.id);
      var qrAttrs = zoom
        ? ' role="button" tabindex="0" aria-describedby="' + prefix + 'zoom-hint" data-pay-zoom'
        : '';
      return '<section class="pay-panel" id="' + id + '" role="tabpanel" aria-labelledby="' + prefix + 'tab-' + esc(c.id) + '" data-channel="' + esc(c.id) + '" hidden>' +
        '<figure class="pay-qr-frame" aria-busy="true"><img class="pay-qr" alt="Thai QR พร้อมเพย์ ' + esc(c.name) + '" width="' + CARD_W + '" height="' + CARD_H + '" data-channel="' + esc(c.name) + '" data-channel-id="' + esc(c.id) + '"' + qrAttrs + '></figure>' +
        '<dl class="pay-facts">' +
          '<div class="pay-fact"><dt>ชื่อบัญชี</dt><dd>' + holder + '</dd></div>' +
          '<div class="pay-fact"><dt>เลขที่บัญชี</dt><dd class="pay-fact-num"><span class="account-num" id="' + id + '-num">' + esc(c.account) + '</span>' +
            '<button type="button" class="copy-btn pay-copy" data-pay-copy="' + esc(c.account.replace(/\D/g, '')) + '" aria-describedby="' + id + '-num">Copy</button></dd></div>' +
          '<div class="pay-fact"><dt>' + esc(c.providerLabel) + '</dt><dd class="pay-fact-bank"><img src="' + esc(abs(base, c.logo)) + '" alt="" width="20" height="20" decoding="async">' + esc(c.provider) + '</dd></div>' +
        '</dl>' +
        '<div class="pay-actions">' +
          '<button type="button" class="pay-btn pay-btn--primary" data-pay-save>' + icon(ICON_DOWNLOAD) + 'บันทึก QR</button>' +
          '<button type="button" class="pay-btn" data-pay-link>' + icon(ICON_LINK) + 'คัดลอกลิงก์</button>' +
        '</div>' +
      '</section>';
    }).join('');

    return '<div class="pay-tabs" role="tablist" aria-label="ช่องทางรับเงิน">' + tabs + '</div>' +
      amount +
      panels +
      '<div class="pay-guide">' +
        '<h4 class="pay-guide-title">วิธีโอน</h4>' +
        '<ol class="pay-steps pay-steps--scan">' +
          '<li>เปิดแอปธนาคารในมือถือ แล้วเลือก<b>สแกน</b></li>' +
          '<li class="pay-step-qr">สแกน QR บนจอนี้</li>' +
          '<li>ตรวจว่าชื่อผู้รับคือ <b>' + holder + '</b> แล้วยืนยัน</li>' +
        '</ol>' +
        '<ol class="pay-steps pay-steps--save">' +
          '<li>กด<b>บันทึก QR</b> เก็บรูปลงเครื่อง</li>' +
          '<li class="pay-step-qr">เปิดแอปธนาคาร เลือก<b>สแกน</b> แล้วเลือกรูปจากคลังภาพ</li>' +
          '<li>ตรวจว่าชื่อผู้รับคือ <b>' + holder + '</b> แล้วยืนยัน</li>' +
        '</ol>' +
      '</div>' +
      (zoom ? '<p class="pay-status" id="' + prefix + 'zoom-hint">กดที่ QR เพื่อขยาย</p>' : '') +
      '<p class="pay-status" role="status" aria-live="polite"></p>';
  }

  var HINT_NONE = 'ไม่ใส่ยอด ผู้โอนกรอกยอดเองในแอป';

  /* A refused keystroke changes nothing, so say why for a moment, then show the usual hint. */
  function noteLimit(container) {
    var hint = container.querySelector('.pay-amount-hint');
    if (!hint) return;
    hint.textContent = 'ใส่ได้สูงสุด 9,999,999.99 บาท ทศนิยมไม่เกิน 2 ตำแหน่ง';
    hint.classList.add('is-error');
    clearTimeout(hint._payTimer);
    hint._payTimer = setTimeout(function () { applyInput(container); }, 2200);
  }

  /* Reads the field, updates the hint and the how-to, and redraws when the amount changed. */
  function applyInput(container, redraw) {
    var state = container._pay;
    if (!state) return;
    var input = container.querySelector('.pay-amount-input');
    var hint = container.querySelector('.pay-amount-hint');
    var clear = container.querySelector('[data-pay-clear]');
    var parsed = parseAmount(input.value);
    clear.hidden = !input.value;
    input.setAttribute('aria-invalid', parsed.ok ? 'false' : 'true');
    hint.classList.toggle('is-error', !parsed.ok);
    if (!parsed.ok) {
      hint.textContent = parsed.message;
      cancelPaint(state);
      container.classList.add('is-stale');
      return;
    }
    hint.textContent = parsed.value ? 'QR ใส่ยอด ฿' + money(parsed.value) + ' ให้แล้ว ผู้โอนสแกนแล้วยืนยันได้เลย' : HINT_NONE;
    var steps = container.querySelectorAll('.pay-step-qr');
    if (steps[0]) steps[0].textContent = parsed.value ? 'สแกน QR บนจอนี้ ยอด ฿' + money(parsed.value) + ' จะขึ้นให้เอง' : 'สแกน QR บนจอนี้';
    if (parsed.value === state.amount && !container.classList.contains('is-stale')) return;
    state.amount = parsed.value;
    if (redraw === false) return;
    cancelPaint(state);
    container.classList.add('is-stale');
    state.timer = setTimeout(function () { paint(container); }, 140);
  }

  function setAmount(container, amount) {
    var input = container.querySelector('.pay-amount-input');
    if (!input) {
      if (container._payOpts) container._payOpts.amount = amount;
      return;
    }
    var parsed = parseAmount(amount);
    input.value = parsed.ok && parsed.value ? money(parsed.value) : '';
    applyInput(container);
  }

  function shareUrl(container, channel) {
    var state = container._pay;
    var base = (container._payOpts && container._payOpts.base) || new URL('/', location.href).href;
    return base.replace(/[#?].*$/, '') + '#qr/' + channel + (state && state.amount ? '?amount=' + state.amount : '');
  }

  /* ---------- Behaviour ---------- */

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
    var status = container.querySelector('.pay-status[role="status"]');
    if (!status) return;
    status.textContent = '';
    setTimeout(function () { status.textContent = text; }, 30);
  }

  function flash(button, ok, idle) {
    button.textContent = ok ? 'Copied' : "Couldn't copy";
    button.classList.toggle('is-copied', ok);
    clearTimeout(button._payTimer);
    button._payTimer = setTimeout(function () {
      button.innerHTML = idle;
      button.classList.remove('is-copied');
    }, 1500);
  }

  function bind(container) {
    /* The amount field takes digits and one dot only, up to 9,999,999.99. Anything else typed or
       pasted is dropped as it arrives; a keystroke that would pass the limit is undone. */
    container.addEventListener('beforeinput', function (event) {
      var input = event.target;
      if (!(input instanceof Element) || !input.matches('.pay-amount-input')) return;
      input._payBefore = { value: input.value, start: input.selectionStart, end: input.selectionEnd };
    });

    container.addEventListener('input', function (event) {
      var input = event.target;
      if (!(input instanceof Element) || !input.matches('.pay-amount-input')) return;
      var raw = input.value;
      var caret = input.selectionStart == null ? raw.length : input.selectionStart;
      var cleaned = cleanAmount(raw);
      var refused = false;
      if (cleaned.over) {
        var before = input._payBefore || { value: '', start: 0, end: 0 };
        input.value = before.value;
        try { input.setSelectionRange(before.start, before.end); } catch (_) { /* not focused */ }
        refused = true;
      } else if (cleaned.text !== raw) {
        input.value = cleaned.text;
        var at = cleanAmount(raw.slice(0, caret)).text.length;
        try { input.setSelectionRange(at, at); } catch (_) { /* not focused */ }
      }
      input._payBefore = null;
      applyInput(container);
      if (refused) noteLimit(container);
    });

    /* Leaving the field tidies what was typed: 1250.5 -> 1,250.50. */
    container.addEventListener('change', function (event) {
      var input = event.target;
      if (!(input instanceof Element) || !input.matches('.pay-amount-input')) return;
      var parsed = parseAmount(input.value);
      if (parsed.ok) input.value = parsed.value ? money(parsed.value) : '';
    });

    container.addEventListener('click', function (event) {
      var target = event.target;
      if (!(target instanceof Element)) return;

      var tab = target.closest('.pay-tab');
      if (tab && container.contains(tab)) { select(container, tab.getAttribute('data-channel'), false); return; }

      if (target.closest('[data-pay-retry]')) { mount(container, container._payOpts); return; }

      var preset = target.closest('[data-pay-preset]');
      if (preset) { setAmount(container, preset.getAttribute('data-pay-preset')); return; }

      if (target.closest('[data-pay-clear]')) {
        var input = container.querySelector('.pay-amount-input');
        input.value = '';
        applyInput(container);
        input.focus();
        return;
      }

      var panel = target.closest('.pay-panel');
      if (!panel) return;
      var img = panel.querySelector('.pay-qr');

      var copyBtn = target.closest('[data-pay-copy]');
      if (copyBtn) {
        writeClipboard(copyBtn.getAttribute('data-pay-copy'), copyBtn.parentNode).then(function () {
          flash(copyBtn, true, 'Copy');
          announce(container, 'คัดลอกเลขที่บัญชีแล้ว');
        }, function () { flash(copyBtn, false, 'Copy'); });
        return;
      }

      var linkBtn = target.closest('[data-pay-link]');
      if (linkBtn && container.classList.contains('is-stale')) {
        announce(container, 'แก้ยอดให้ถูกก่อน แล้วค่อยคัดลอกลิงก์');
        return;
      }
      if (linkBtn) {
        var idle = linkBtn._payIdle || (linkBtn._payIdle = linkBtn.innerHTML);
        writeClipboard(shareUrl(container, panel.getAttribute('data-channel')), linkBtn.parentNode).then(function () {
          flash(linkBtn, true, idle);
          announce(container, container._pay && container._pay.amount ? 'คัดลอกลิงก์ขอรับ ฿' + money(container._pay.amount) + ' แล้ว' : 'คัดลอกลิงก์แล้ว');
        }, function () { flash(linkBtn, false, idle); });
        return;
      }

      if (!img.getAttribute('src') || container.classList.contains('is-stale')) return;

      var zoom = target.closest('[data-pay-zoom]');
      if (zoom && container._payOpts.onZoom) { container._payOpts.onZoom(img, zoom); return; }

      var saveBtn = target.closest('[data-pay-save]');
      if (saveBtn && saveBtn.getAttribute('aria-busy') !== 'true') {
        var label = 'QR ' + img.getAttribute('data-channel');
        saveBtn.setAttribute('aria-busy', 'true');
        save(img.getAttribute('src'), img.getAttribute('data-filename'), label).then(function (result) {
          saveBtn.removeAttribute('aria-busy');
          if (result === 'saved') announce(container, 'บันทึก ' + label + ' แล้ว');
        });
      }
    });

    container.addEventListener('keydown', function (event) {
      var target = event.target;
      if (!(target instanceof Element)) return;
      if (target.matches('.pay-amount-input') && event.key === 'Enter') {
        event.preventDefault();
        target.blur();
        return;
      }
      if (target.matches('.pay-qr[data-pay-zoom]') && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        if (container._payOpts.onZoom && target.getAttribute('src') && !container.classList.contains('is-stale')) container._payOpts.onZoom(target, target);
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
    return Promise.all([load(base), loadArt(base)]).then(function (r) {
      container._pay = { data: r[0], art: r[1], amount: '' };
      slot.innerHTML = render(r[0], base, opts.idPrefix || 'pay-', !!opts.onZoom);
      select(container, opts.channel || stored(), false);
      var input = container.querySelector('.pay-amount-input');
      var start = parseAmount(opts.amount || '');
      input.value = start.ok && start.value ? money(start.value) : '';
      applyInput(container, false);
      return paint(container);
    }, function () {
      slot.innerHTML = '<p class="pay-error">โหลดข้อมูลบัญชีไม่สำเร็จ <button type="button" class="pay-retry" data-pay-retry>ลองอีกครั้ง</button></p>';
    }).then(function () { container.removeAttribute('aria-busy'); });
  }

  window.BoombibuPayments = {
    mount: mount,
    select: select,
    setAmount: setAmount,
    images: images,
    save: save,
    parseHash: parseHash,
    payload: payload,
    parseAmount: parseAmount,
    cleanAmount: cleanAmount,
    maskAccount: maskAccount
  };
})();
