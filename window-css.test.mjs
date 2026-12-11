// Checks that Zoom (.window.is-max) can still size every zoomable window.
// Run: node --test window-css.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const here = new URL('./', import.meta.url);
const css = readFileSync(new URL('v2/desktop.css', here), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const html = readFileSync(new URL('index.html', here), 'utf8');

// Innermost rules only: a rule inside @media still matches, since its body holds no braces.
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
  at: m.index,
  selectors: m[1].split(',').map((s) => s.trim()),
  body: m[2],
}));

const noZoom = new Set(
  [...html.matchAll(/<section\b[^>]*\bdata-app="([\w-]+)"[^>]*>/g)]
    .filter((m) => /\bdata-no-zoom\b/.test(m[0]))
    .map((m) => m[1]),
);

test('the .window.is-max rule exists and sets the size', () => {
  const max = rules.find((r) => r.selectors.includes('.window.is-max'));
  assert.ok(max, '.window.is-max rule not found');
  assert.match(max.body, /\bwidth\s*:/);
  assert.match(max.body, /\bheight\s*:/);
});

test('the mobile full-screen app cannot be shrunk by a per-window rule', () => {
  const front = rules.find((r) => r.selectors.includes('.window.is-open.is-mobile-front'));
  assert.ok(front, '.window.is-open.is-mobile-front rule not found');
  for (const prop of ['width', 'height', 'max-width', 'max-height']) {
    const decl = front.body.match(new RegExp(`(?:^|[;\\s])${prop}\\s*:([^;]*)`));
    assert.ok(decl, `${prop} missing`);
    assert.match(decl[1], /!important/, `${prop} needs !important`);
  }
});

test('no per-window size rule after .window.is-max overrides Zoom', () => {
  const maxAt = rules.find((r) => r.selectors.includes('.window.is-max')).at;
  const sizing = /(^|[;\s])(max-|min-)?(width|height)\s*:/;
  const offenders = [];
  for (const rule of rules) {
    if (rule.at < maxAt || !sizing.test(rule.body)) continue;
    for (const sel of rule.selectors) {
      // Same specificity as .window.is-max and later in the file, so it wins unless it opts out.
      const m = sel.match(/^\.window\[data-app="([\w-]+)"\]$/);
      if (m && !noZoom.has(m[1])) offenders.push(sel);
    }
  }
  assert.deepEqual(offenders, [], 'add :not(.is-max) to these selectors, or move them above .window.is-max');
});
