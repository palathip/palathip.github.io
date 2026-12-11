// Checks Homelab link building. Run: node --test homelab.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const here = new URL('./', import.meta.url);
const context = { window: {}, URL };
vm.runInNewContext(readFileSync(new URL('homelab.js', here), 'utf8'), context);
const lab = context.window.BoombibuHomelab;
// Objects built inside the vm belong to that realm, so compare their data.
const plain = (value) => JSON.parse(JSON.stringify(value));

test('AdGuard opens the host with no port, and other services add theirs', () => {
  assert.equal(lab.serviceUrl('192.0.2.10', 80), 'http://192.0.2.10');
  assert.equal(lab.serviceUrl('192.0.2.10/', 80), 'http://192.0.2.10');
  assert.equal(lab.serviceUrl('192.0.2.10', 8090), 'http://192.0.2.10:8090');
  assert.equal(lab.serviceUrl('198.51.100.20/', 8091), 'http://198.51.100.20:8091');
});

test('a typed http or https scheme is preserved', () => {
  assert.equal(lab.serviceUrl('https://opi.example/', 80), 'https://opi.example');
  assert.equal(lab.serviceUrl('https://opi.example', 8090), 'https://opi.example:8090');
  assert.equal(lab.serviceUrl('http://203.0.113.5:9999/', 8090), 'http://203.0.113.5:8090');
  assert.equal(lab.serviceUrl('HTTP://203.0.113.5', 80), 'http://203.0.113.5');
});

test('empty, incomplete, and non-http values do not open a tab', () => {
  assert.equal(lab.serviceUrl('', 80), '');
  assert.equal(lab.serviceUrl('   ', 8090), '');
  assert.equal(lab.serviceUrl('http://', 80), '');
  assert.equal(lab.serviceUrl('https://', 8091), '');
  assert.equal(lab.serviceUrl('javascript:alert(1)', 80), '');
  assert.equal(lab.serviceUrl('http://user:pass@host', 80), '');
});

test('tidyHost strips trailing slashes without eating the scheme', () => {
  assert.equal(lab.tidyHost(' http://host/ '), 'http://host');
  assert.equal(lab.tidyHost('https://'), 'https://');
  assert.equal(lab.tidyHost('192.0.2.10///'), '192.0.2.10');
});

test('stored state only accepts the two modes and string hosts', () => {
  assert.deepEqual(plain(lab.normalize(null)), {
    unlocked: false,
    mode: 'tailscale',
    tailscaleHost: '',
    lanHost: '',
  });
  assert.equal(lab.activeHost({ mode: 'lan', lanHost: '198.51.100.20', tailscaleHost: '192.0.2.10' }), '198.51.100.20');
  assert.equal(lab.activeHost({ mode: 'nope', tailscaleHost: '192.0.2.10' }), '192.0.2.10');
  assert.equal(lab.normalize({ unlocked: '1' }).unlocked, false);
  assert.equal(lab.normalize({ unlocked: true }).unlocked, true);
});
