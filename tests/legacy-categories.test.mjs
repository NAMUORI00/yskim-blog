import { test } from "node:test";
import assert from "node:assert/strict";
import { isLegacyCategoryUrl, legacyArchivePages } from "../src/lib/legacy-categories.mjs";

test("old category pages keep their published order, children and URL even after reclassification", () => {
  const previous = {"이전 분류": [
    ["z", "첫째"], ["a", "둘째"], ["c", "첫째", "둘째"], ["d"], ["removed", "폐지"], ["f"], ["b", "첫째"]
  ]};
  const bySlug = new Map(["a","b","c","d","f","z","new-post"].map(slug => [slug, {slug}]));
  const taxonomy = {bySlug, categories: [{url: "/categories/새-분류/", children: []}]};
  const archives = legacyArchivePages(taxonomy, previous);
  const parent = archives.find(x => x.path === "이전-분류");
  assert.deepEqual(parent.posts, ["z","a","c","d","f"]);
  assert.deepEqual(archives.find(x => x.path === "이전-분류/page/2").posts, ["b"]);
  const child = archives.find(x => x.path === "이전-분류/sub/첫째");
  assert.deepEqual(child.posts, ["z","c","b"]);
  assert.equal(child.parent.url, parent.base);
  assert.deepEqual(child.views.map(x => x.label), ["전체","둘째","첫째"]);
  assert.equal(archives.length,4);
});

test("active category and child routes take precedence", () => {
  const route = "/categories/이전/";
  const taxonomy = {bySlug: new Map([["one", {}]]),
    categories: [{url: route, children: [{url: route+"sub/현재/"}]}]};
  const output=legacyArchivePages(taxonomy, {"이전":[["one","현재","과거"]]});
  assert.deepEqual(output.map(x=>x.path), ["이전/sub/과거"]);
});

test("sitemap retains live views and articles while omitting retired category URLs", () => {
  const base="https://blog.namuori.net";
  assert.equal(isLegacyCategoryUrl(base+"/categories/연구와-논문-기록/sub/원고-작성과-출판/page/2/"),true);
  assert.equal(isLegacyCategoryUrl(base+"/categories/일상과-취미/sub/게임-취미/"),false);
  assert.equal(isLegacyCategoryUrl(base+"/categories/정보-검색/"),false);
  assert.equal(isLegacyCategoryUrl(base+"/posts/연구와-논문-기록/"),false);
});
