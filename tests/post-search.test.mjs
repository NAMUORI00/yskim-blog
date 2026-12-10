import assert from "node:assert/strict";
import test from "node:test";
import { loadSearchIndex, searchPosts } from "../src/lib/post-search.ts";

const article = {
  title: "클라우드 계정", summary: "첫 청구 비용", slug: "gpu-report", href: "/posts/gpu-report/", date: "2026-10-29",
  categories: ["개발 도구"], subcategories: ["클라우드 운영"], tags: ["compute"],
};
const diary = {
  title: "여행 노트", summary: "주말 이야기", slug: "한글 일기", href: "/posts/한글 일기/", date: "2026-11-30",
  categories: ["일상과 취미"], subcategories: ["일상 일기"], tags: ["기록"],
};
const items = [diary, article];

test("all search fields, Korean composition, and shared article URLs work in publication order", () => {
  for (const query of ["클라우드 계정", "청구", "GPU-report", "/posts/gpu-report/", "2026-10", "개발 도구", "클라우드 운영", "Compute"]) {
    assert.deepEqual(searchPosts(items, query), [article], query);
  }
  assert.deepEqual(searchPosts(items, " compute 청구 "), []);
  assert.deepEqual(searchPosts(items, "  첫 청구  "), [article]);
  assert.deepEqual(searchPosts(items, "여행".normalize("NFD")), [diary]);
  assert.deepEqual(searchPosts(items, "https://blog.namuori.net/posts/"+encodeURIComponent("한글 일기")+"/?q=test#top"), [diary]);
  assert.deepEqual(searchPosts(items, ""), items);
  assert.deepEqual(searchPosts(items, "2026"), items);
  assert.deepEqual(searchPosts(items, "없는 검색어"), []);
});

test("concurrent controls share a request and a failed load can be retried", async (t) => {
  const responses = [new Response("", {status: 503}), Response.json([{href: "broken"}]), Response.json(items)];
  const fetch = t.mock.method(globalThis, "fetch", async (url) => {
    assert.equal(url, "/search/index.json");
    return responses.shift();
  });
  const failure = loadSearchIndex();
  assert.equal(loadSearchIndex(), failure);
  await assert.rejects(failure, /503/);
  await assert.rejects(loadSearchIndex(), /Invalid search index/);
  const [first, second] = await Promise.all([loadSearchIndex(), loadSearchIndex()]);
  assert.deepEqual(first, items);
  assert.equal(first, second);
  assert.equal(await loadSearchIndex(), first);
  assert.equal(fetch.mock.callCount(), 3);
});
