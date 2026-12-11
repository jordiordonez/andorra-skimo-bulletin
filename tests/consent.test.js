import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  ANALYTICS_ID,
  readConsent,
  saveConsent,
  startAnalytics,
  stopAnalytics,
} from "../src/utils/consent.js";

const storage = () => {
  const data = new Map();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  };
};

test("no answer is different from a refusal, and a broken value counts as no answer", () => {
  const store = storage();
  assert.equal(readConsent(store), null);
  saveConsent(false, store);
  assert.equal(readConsent(store), false);
  saveConsent(true, store);
  assert.equal(readConsent(store), true);
  store.setItem("skimo-consent", "{broken");
  assert.equal(readConsent(store), null);
  store.setItem("skimo-consent", '{"analytics":"yes"}');
  assert.equal(readConsent(store), null);
});

test("the page itself never requests Google or any font server", () => {
  const root = new URL("..", import.meta.url);
  const page = readFileSync(new URL("index.html", root), "utf8");
  const css = readFileSync(new URL("src/index.css", root), "utf8");
  // The Search Console verification tag is allowed: it is static text.
  assert.ok(!/<script[^>]*\bsrc=["']https?:/i.test(page));
  assert.ok(!/googletagmanager|google-analytics|gtag\(/i.test(page));
  assert.ok(!/fonts\.googleapis|fonts\.gstatic|@import url\(/.test(css));
});

test("analytics loads once after consent and withdrawing removes its cookies", () => {
  const scripts = [];
  const written = [];
  const doc = {
    createElement: () => ({}),
    head: { append: (script) => scripts.push(script) },
    get cookie() {
      return "_ga=GA1.1.1; _ga_7848EW2LVN=GS1.1; other=1";
    },
    set cookie(value) {
      written.push(value);
    },
  };
  startAnalytics(doc);
  startAnalytics(doc);
  assert.equal(scripts.length, 1);
  assert.match(scripts[0].src, /googletagmanager\.com\/gtag\/js\?id=G-7848EW2LVN$/);
  stopAnalytics(doc);
  assert.equal(globalThis[`ga-disable-${ANALYTICS_ID}`], true);
  assert.ok(written.some((cookie) => cookie.startsWith("_ga=;")));
  assert.ok(written.some((cookie) => cookie.startsWith("_ga_7848EW2LVN=;")));
  assert.ok(!written.some((cookie) => cookie.startsWith("other=")));
});
