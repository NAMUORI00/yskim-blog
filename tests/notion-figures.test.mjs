import test from "node:test";
import assert from "node:assert/strict";
import { notionFigures } from "../src/lib/notion-figures.mjs";

const text = (value) => ({ type: "text", value });
const element = (tagName, children, properties = {}) => ({ type: "element", tagName, children, properties });
const imageParagraph = (alt, src = "/images/notion/sample/image-1.png") => element("p", [element("img", [], { src, alt })]);

test("pairs an original caption and keeps its formatting and the separate image description", () => {
  const original = imageParagraph("온도계 두 개");
  const caption = [text("그림 1. "), element("code", [text("null")]), text("과 0을 구분한다.")];
  const next = element("p", [text("이어지는 문단")]);
  const tree = { children: [original, text("\n"), element("p", caption), text("\n"), next] };
  notionFigures()(tree);
  const [figure, , following] = tree.children;
  assert.equal(following, next);
  assert.equal(figure.tagName, "figure");
  assert.equal(figure.children[1].children, caption);
  assert.equal(figure.children[0].properties.ariaLabel, "그림 1 크게 보기");
  assert.equal(figure.children[0].properties.href, original.children[0].properties.src);
  assert.equal(figure.children[0].children[0].properties.alt, "온도계 두 개");
});

test("shows a numbered description once and leaves uncaptioned or non-Notion images alone", () => {
  const plain = imageParagraph("image");
  const external = imageParagraph("그림 1. 예제", "/external.png");
  const paragraph = element("p", [text("다음에는 다른 문제를 살펴본다.")]);
  const tree = { children: [imageParagraph("그림 2. 센서가 비어 있다."), paragraph, plain, external] };
  notionFigures()(tree);
  assert.deepEqual(tree.children[0].children[1].children, [text("그림 2. 센서가 비어 있다.")]);
  assert.deepEqual(tree.children.slice(1), [paragraph, plain, external]);
});
