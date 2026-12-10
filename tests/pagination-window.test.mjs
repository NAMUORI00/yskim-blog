import assert from "node:assert/strict";
import test from "node:test";
import { pageWindow } from "../src/lib/taxonomy.mjs";

test("short archives show every page", () => {
  for (let pages = 1; pages <= 7; pages++) {
    const expected = Array.from({ length: pages }, (_, index) => index + 1);
    for (const page of expected) assert.deepEqual(pageWindow(page, pages), expected);
  }
});

test("a long archive shows its ends and the neighbourhood of the current page", () => {
  for (const page of [1, 2, 4]) assert.deepEqual(pageWindow(page, 41), [1, 2, 3, 4, 5, null, 41]);
  assert.deepEqual(pageWindow(21, 41), [1, null, 20, 21, 22, null, 41]);
  for (const page of [38, 40, 41]) assert.deepEqual(pageWindow(page, 41), [1, null, 37, 38, 39, 40, 41]);
  for (let pages = 8; pages <= 41; pages++) {
    for (let page = 1; page <= pages; page++) {
      const window = pageWindow(page, pages);
      assert.equal(window.length, 7);
      assert.equal(window[0], 1);
      assert.equal(window.at(-1), pages);
      for (const neighbour of [page - 1, page, page + 1].filter(n => n >= 1 && n <= pages)) {
        assert.ok(window.includes(neighbour));
      }
      window.forEach((n, i) => {
        if (n === null) assert.ok(window[i + 1] - window[i - 1] >= 3);
      });
    }
  }
});
