import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("previous dotted child names and their numbered pages redirect to the corresponding archive", () => {
  const file = readFileSync(new URL("../static/_redirects", import.meta.url), "utf8");
  const rules = new Map(file.split(/\r?\n/).filter((row) => row.startsWith("/categories/")).map((row) => {
    const [from, to, status] = row.split(/\s+/);
    return [from, [to, status]];
  }));
  const roots = [...rules.keys()].filter((from) => /^\/categories\/[^/]+\/sub\/[^/]*·[^/]*$/.test(from));
  assert.equal(roots.length, 12);
  for (const root of roots) {
    const [target, status] = rules.get(root);
    const parent = root.slice(0, root.indexOf("/sub/") + 5);
    assert.ok(target.startsWith(parent) && target.endsWith("/") && !target.includes("·"));
    assert.equal(status, "301");
    for (const suffix of ["/", "/page/1", "/page/1/"]) {
      assert.deepEqual(rules.get(root + suffix), [target, "301"], root + suffix);
    }
    for (const suffix of ["/page/:number", "/page/:number/"]) {
      assert.deepEqual(rules.get(root + suffix), [target + "page/:number/", "301"], root + suffix);
    }
  }
});
