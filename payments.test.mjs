// Checks the Thai QR payload that payments.js builds. Run: node --test payments.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const here = new URL('./', import.meta.url);
const context = { window: {} };
vm.runInNewContext(readFileSync(new URL('payments.js', here), 'utf8'), context);
const pay = context.window.BoombibuPayments;
const data = JSON.parse(readFileSync(new URL('payments.json', here), 'utf8'));

// What the bank's own slips (the old images/qr-payment*.png) decode to, byte for byte.
const SLIPS = {
  kbank: '00020101021129390016A000000677010111031500499901294919353037645802TH6304E214',
  make: '00020101021129390016A000000677010111031500466600011133053037645802TH63048C0F',
};

test('without an amount, each channel rebuilds its bank slip exactly', () => {
  for (const channel of data.channels) {
    assert.equal(pay.payload(channel.promptpay, ''), SLIPS[channel.id], channel.id);
  }
});

test('with an amount, the QR is dynamic and carries tag 54', () => {
  assert.equal(
    pay.payload('004999012949193', '1250.50'),
    '00020101021229390016A0000006770101110315004999012949193530376454071250.505802TH630411E2',
  );
  assert.equal(
    pay.payload('004666000111330', '500.00'),
    '00020101021229390016A000000677010111031500466600011133053037645406500.005802TH63047F19',
  );
});

test('every payload ends in a valid CRC16-CCITT', () => {
  const crc = (text) => {
    let c = 0xffff;
    for (const ch of Buffer.from(text, 'latin1')) {
      c ^= ch << 8;
      for (let i = 0; i < 8; i++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff;
    }
    return c.toString(16).toUpperCase().padStart(4, '0');
  };
  for (const amount of ['', '0.01', '1.00', '99.99', '1000.00', '9999999.99']) {
    const p = pay.payload('004999012949193', amount);
    assert.equal(p.slice(-4), crc(p.slice(0, -4)), amount);
  }
});

test('parseAmount normalises what people type', () => {
  const ok = (text, value) => assert.deepEqual({ ...pay.parseAmount(text) }, { ok: true, value }, text);
  ok('', '');
  ok('   ', '');
  ok('500', '500.00');
  ok('1,250.5', '1250.50');
  ok('฿ 300', '300.00');
  ok('.5', '0.50');
  ok('12.', '12.00');
  ok('9999999.99', '9999999.99');
});

test('parseAmount refuses what a bank app would not take', () => {
  for (const text of ['0', '0.00', '-5', '12.345', 'abc', '1e3', '10000000', '1.2.3']) {
    assert.equal(pay.parseAmount(text).ok, false, text);
  }
});

test('cleanAmount keeps digits and one dot only', () => {
  const clean = (text) => pay.cleanAmount(text).text;
  assert.equal(clean('abc'), '');
  assert.equal(clean('12a3'), '123');
  assert.equal(clean('฿1,250.5'), '1250.5');
  assert.equal(clean('-500'), '500');
  assert.equal(clean('1e3'), '13');
  assert.equal(clean('1.2.3'), '1.23');
  assert.equal(clean('007'), '7');
  assert.equal(clean('0'), '0');
  assert.equal(clean('.5'), '0.5');
  assert.equal(clean('00.50'), '0.50');
  assert.equal(clean('12.'), '12.');
  assert.equal(clean(' 3 0 0 '), '300');
  assert.equal(clean('๑๒๓'), '');
});

test('cleanAmount flags anything above 9,999,999.99', () => {
  const over = (text) => pay.cleanAmount(text).over;
  assert.equal(over('9999999.99'), false);
  assert.equal(over('9,999,999.99'), false);
  assert.equal(over('0009999999'), false);
  assert.equal(over('10000000'), true);
  assert.equal(over('1.234'), true);
  assert.equal(over('99999999.9'), true);
});

test('parseHash reads the channel and amount from a share link', () => {
  const read = (hash) => ({ ...pay.parseHash(hash) });
  assert.deepEqual(read('#qr'), { channel: '', amount: '' });
  assert.deepEqual(read('#qr/kbank'), { channel: 'kbank', amount: '' });
  assert.deepEqual(read('#qr/make?amount=500'), { channel: 'make', amount: '500.00' });
  assert.deepEqual(read('#qr?amount=1250.5'), { channel: '', amount: '1250.50' });
  assert.deepEqual(read('#qr/kbank?amount=oops'), { channel: 'kbank', amount: '' });
  assert.equal(pay.parseHash('#resume'), null);
});

test('maskAccount matches what the slips print', () => {
  assert.equal(pay.maskAccount('517-2-15834-1'), 'xxx-x-x5834-x');
  assert.equal(pay.maskAccount('093-1-36473-1'), 'xxx-x-x6473-x');
});

test('payments.json has a PromptPay ID for every channel', () => {
  for (const channel of data.channels) {
    assert.match(channel.promptpay, /^\d{15}$/, channel.id);
    assert.ok(!('qr' in channel), `${channel.id} still points at a slip image`);
  }
});
