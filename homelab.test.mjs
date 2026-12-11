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

test('https port 443 stays off the URL, and 443 on http does not', () => {
  assert.equal(lab.serviceUrl('https://host.ts.net', 443), 'https://host.ts.net');
  assert.equal(lab.serviceUrl('http://192.0.2.10', 443), 'http://192.0.2.10:443');
});

test('a Tailscale MagicDNS name uses Serve HTTPS ports', () => {
  const services = [
    [80, 443, 'https://host.ts.net', 443],
    [8090, 8443, 'https://host.ts.net:8443', 8443],
    [8091, 8444, 'https://host.ts.net:8444', 8444],
    [8092, 8445, 'https://host.ts.net:8445', 8445],
  ];
  for (const [httpPort, httpsPort, url, port] of services) {
    assert.deepEqual(plain(lab.serviceLink('host.ts.net/', 'tailscale', httpPort, httpsPort)), {
      url, port, https: true,
    });
    assert.deepEqual(plain(lab.serviceLink('https://host.ts.net', 'tailscale', httpPort, httpsPort)), {
      url, port, https: true,
    });
    assert.deepEqual(plain(lab.serviceLink('http://HOST.TS.NET', 'tailscale', httpPort, httpsPort)), {
      url, port, https: true,
    });
  }
  assert.equal(lab.serveHttps('host.ts.net/', 'tailscale'), true);
  assert.equal(lab.serveHttps('notts.net', 'tailscale'), false);
  assert.equal(lab.serveHttps('evil.ts.net.example', 'tailscale'), false);
  assert.equal(lab.serveHttps('a.b.ts.net', 'tailscale'), true);
});

test('a plain Tailscale IP stays on the HTTP ports', () => {
  assert.deepEqual(plain(lab.serviceLink('192.0.2.10', 'tailscale', 80, 443)), {
    url: 'http://192.0.2.10', port: 80, https: false,
  });
  assert.deepEqual(plain(lab.serviceLink('192.0.2.10', 'tailscale', 8090, 8443)), {
    url: 'http://192.0.2.10:8090', port: 8090, https: false,
  });
  assert.deepEqual(plain(lab.serviceLink('192.0.2.10', 'tailscale', 8092, 8445)), {
    url: 'http://192.0.2.10:8092', port: 8092, https: false,
  });
  assert.equal(lab.serveHttps('192.0.2.10', 'tailscale'), false);
});

test('an explicit https Tailscale host uses Serve ports even for an IP', () => {
  assert.deepEqual(plain(lab.serviceLink('https://192.0.2.10/', 'tailscale', 8090, 8443)), {
    url: 'https://192.0.2.10:8443', port: 8443, https: true,
  });
  assert.deepEqual(plain(lab.serviceLink('https://192.0.2.10', 'tailscale', 80, 443)), {
    url: 'https://192.0.2.10', port: 443, https: true,
  });
});

test('LAN stays on HTTP ports unless the host is typed as https', () => {
  assert.equal(lab.serveHttps('host.ts.net', 'lan'), false);
  assert.deepEqual(plain(lab.serviceLink('host.ts.net', 'lan', 8091, 8444)), {
    url: 'http://host.ts.net:8091', port: 8091, https: false,
  });
  assert.deepEqual(plain(lab.serviceLink('192.0.2.10', 'lan', 8092, 8445)), {
    url: 'http://192.0.2.10:8092', port: 8092, https: false,
  });
  assert.deepEqual(plain(lab.serviceLink('https://192.0.2.10', 'lan', 8090, 8443)), {
    url: 'https://192.0.2.10:8090', port: 8090, https: true,
  });
  assert.deepEqual(plain(lab.serviceLink('https://192.0.2.10', 'lan', 80, 443)), {
    url: 'https://192.0.2.10', port: 80, https: true,
  });
});

test('RustDesk copy keeps the hostname and drops scheme and port', () => {
  assert.equal(lab.hostForCopy('https://host.ts.net/'), 'host.ts.net');
  assert.equal(lab.hostForCopy('http://192.0.2.10:8092'), '192.0.2.10');
  assert.equal(lab.hostForCopy('HOST.TS.NET'), 'host.ts.net');
  assert.equal(lab.hostForCopy(''), '');
  assert.equal(lab.hostForCopy('https://'), '');
  assert.equal(lab.hostForCopy('http://user:pass@host.ts.net'), '');
});

test('real homelab addresses stay out of the source', () => {
  const banned = [
    ['100', '118', '46', '103'].join('.'),
    ['192', '168', '1', '53'].join('.'),
    ['orangepizero3', 'taileb1d3b', 'ts.net'].join('.'),
  ];
  const files = ['homelab.js', 'homelab.test.mjs', 'index.html', 'v2/desktop.js', 'v2/desktop.css', 'CLAUDE.md'];
  for (const file of files) {
    const text = readFileSync(new URL(file, here), 'utf8');
    for (const secret of banned) {
      assert.equal(text.includes(secret), false, `${file} contains a real homelab address`);
    }
  }
});
