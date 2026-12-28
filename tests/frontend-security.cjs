'use strict';

// Run with Node 24 and Playwright available via NODE_PATH or node_modules.
// BROWSER_EXECUTABLE may point to an installed Chromium/Edge; no server or DB is needed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..', 'wwwroot');
const val = 'lib/jquery-validation/dist';
const officialVersion = 'v1.23.0';
const variants = [['source', '.js'], ['minified', '.min.js']];

for (const [label, suffix] of variants) {
  test(`${label}: verified jQuery Validation release`, () => {
    for (const name of ['jquery.validate', 'additional-methods']) {
      const file = path.join(root, val, `${name}${suffix}`);
      assert.ok(fs.readFileSync(file, 'utf8').slice(0, 400).includes(officialVersion));
    }
  });
}

test('local browser: URL validation, unobtrusive forms, and hash escaping', { timeout: 30000 }, async (t) => {
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {}),
    args: ['--disable-background-networking', '--disable-component-update', '--no-first-run']
  });
  try {
    for (const [label, suffix] of variants) {
      await t.test(label, { timeout: 10000 }, async () => {
        const page = await browser.newPage();
        try {
          await page.route('**/*', route => route.abort());
          await page.setContent(`<form id="form">
            <input id="Email" name="Email" data-val="true" data-val-required="Required" data-val-email="Invalid email" />
            <span data-valmsg-for="Email" data-valmsg-replace="true"></span>
          </form>`);
          for (const script of [
            `lib/jquery/dist/jquery${suffix}`,
            `${val}/jquery.validate${suffix}`,
            `${val}/additional-methods${suffix}`,
            `lib/jquery-validation-unobtrusive/jquery.validate.unobtrusive${suffix}`,
            `js/materialize${suffix}`,
          ]) await page.addScriptTag({ path: path.join(root, script) });

          const result = await page.evaluate(() => {
            const context = { optional: () => false };
            const run = (method, value) => Boolean($.validator.methods[method].call(context, value, {}));
            const start = performance.now();
            const urls = ['url', 'url2'].map(method => ({
              method,
              valid: run(method, 'https://example.com/path?q=1'),
              invalid: run(method, 'not a URL'),
              longValid: run(method, 'https://example.com/' + 'a'.repeat(512)),
              boundedInvalid: run(method, '//0.' + '00.'.repeat(10) + 'invalid space'),
            }));
            const elapsed = performance.now() - start;
            $.validator.unobtrusive.parse('#form');
            const validator = $('#form').data('validator');
            validator.settings.ignore = [];
            const empty = $('#form').valid();
            const requiredMessage = $('[data-valmsg-for="Email"]').text();
            $('#Email').val('not-an-email');
            const invalidEmail = $('#form').valid();
            $('#Email').val('test@example.invalid');
            const validEmail = $('#form').valid();

            const id = 'a\\b:c.d';
            const target = document.createElement('div');
            target.id = id;
            document.body.append(target);
            const escaped = M.escapeHash(`#${id}`);
            const hashMatches = document.querySelector(escaped) === target;
            return { urls, elapsed, empty, requiredMessage, invalidEmail, validEmail, hashMatches };
          });
          for (const row of result.urls) {
            assert.equal(row.valid, true, `${row.method}: valid URL`);
            assert.equal(row.invalid, false, `${row.method}: malformed URL`);
            assert.equal(row.longValid, true, `${row.method}: bounded long valid URL`);
            assert.equal(row.boundedInvalid, false, `${row.method}: bounded malformed URL`);
          }
          assert.ok(result.elapsed < 1000, `URL validation took ${result.elapsed}ms`);
          assert.equal(result.empty, false);
          assert.equal(result.requiredMessage, 'Required');
          assert.equal(result.invalidEmail, false);
          assert.equal(result.validEmail, true);
          assert.equal(result.hashMatches, true, 'Materialize must escape backslash and existing special characters');
        } finally {
          await page.close();
        }
      });
    }
  } finally {
    await browser.close();
  }
});
