import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { unified } from "unified";
import remarkParse from "remark-parse";

import {
  assertNoUnsupportedGeneratedMarkdown,
  buildPostDocument,
  buildStaticPageDocument,
  convertPageToMarkdown,
  hasTemporaryNotionUrl,
  isStaticPageRecord,
  pageToPost,
  pageToStaticPage,
  prepareGeneratedContent,
  queryPublishedPages,
  assetDirName,
  rewriteMarkdownAssetUrls,
  rewriteMarkdownImageUrls,
  toPlayerEmbedUrl,
  videoEmbedTag,
  videoFileTag,
  mediaSrc,
  notionImageMarkdown,
  programScreenFigure,
  fileLinkTag,
  fileAttachmentTag,
  pdfEmbedTag,
  resolveNotionSourceConfig,
  bookmarkTag,
  tweetTag,
  isTweetUrl,
  mermaidTag,
  collectRemoteMarkdownAssets,
  normalizeCustomFrontMatter,
  POST_DB_PROPERTIES,
  SITE_DB_PROPERTIES,
} from "../scripts/notion-content.mjs";

test("plain bracketed image captions survive export and signed URL rewriting", () => {
  const url = "https://secure.notion-static.com/object.png?X-Amz-Expires=3600";
  const path = "/images/notion/formulas/image-3.png";
  for (const alt of ["수식 셀은 [object Object]로 보인다.", "닫는 ]와 여는 [ 및 &#91;"]) {
    const md = notionImageMarkdown({ type: "file", file: { url }, caption: [{ plain_text: alt }] });
    assert.deepEqual(collectRemoteMarkdownAssets(md), [{ url, kind: "image" }]);
    const output = rewriteMarkdownAssetUrls(md, new Map([[url, path]]));
    const node = unified().use(remarkParse).parse(output).children[0].children[0];
    assert.equal(node.type, "image");
    assert.equal(node.alt, alt);
    assert.equal(node.url, path);
  }
});

test("an editorial screenshot keeps its published path, caption and source without renumbering Notion images", () => {
  const image = {
    type: "external",
    external: { url: "https://blog.namuori.net/media/programs/editor.webp" },
    caption: [{ plain_text: "편집기 화면. " }, { plain_text: "공식 문서", href: "https://example.org/reference" }],
  };
  const html = programScreenFigure(image);
  assert.match(html, /<img src="\/media\/programs\/editor\.webp"/);
  assert.match(html, /<figcaption>편집기 화면\. <a href="https:\/\/example\.org\/reference">공식 문서<\/a><\/figcaption>/);
  assert.deepEqual(collectRemoteMarkdownAssets(html), []);
  assert.equal(programScreenFigure({ type: "file", file: { url: image.external.url } }), undefined);
  assert.equal(programScreenFigure({ ...image, external: { url: "https://elsewhere.org/media/programs/editor.webp" } }), undefined);
});

test("program images link to their registered credit and locally drawn diagrams credit the author", () => {
  const makeImage = (path, caption) => ({
    type: "external",
    external: { url: "https://blog.namuori.net/media/programs/" + path },
    caption: [{ plain_text: caption }],
  });
  const screenshot = programScreenFigure(makeImage("chrome-console.webp", "크롬 개발자 도구."));
  assert.match(screenshot, /rel="license" href="https:\/\/creativecommons.org\/licenses\/by\/4.0\/"/);
  assert.match(screenshot, /자료 원문<\/a>/);
  const diagram = programScreenFigure(makeImage("diagnostics/update-worker-recovery-checks.webp", "정지 판정. 그림 나무오리"));
  assert.match(diagram, /<figcaption>정지 판정\. 그림 나무오리<\/figcaption>/);
});

const notionPage = {
  id: "37ddcd44-779f-81ca-b0c8-ff017ae62cc1",
  properties: {
    Title: {
      type: "title",
      title: [{ plain_text: "Notion publishing smoke test" }],
    },
    Status: { type: "select", select: { name: "Published" } },
    Slug: {
      type: "rich_text",
      rich_text: [{ plain_text: "notion-publishing-smoke-test" }],
    },
    Date: { type: "date", date: { start: "2026-06-12" } },
    Category: { type: "select", select: { name: "운영 노트" } },
    Tags: {
      type: "multi_select",
      multi_select: [{ name: "notion" }, { name: "workflow" }],
    },
    Summary: {
      type: "rich_text",
      rich_text: [{ plain_text: "Notion CMS smoke test." }],
    },
    Canonical: { type: "url", url: "" },
    Comments: { type: "checkbox", checkbox: true },
    "custom-front-matter": {
      type: "rich_text",
      rich_text: [],
    },
  },
};

const notionStaticPage = {
  id: "47ddcd44-779f-81ca-b0c8-ff017ae62cc2",
  properties: {
    Title: {
      type: "title",
      title: [{ plain_text: "Home README" }],
    },
    Status: { type: "select", select: { name: "Published" } },
    Type: { type: "select", select: { name: "Page" } },
    Slug: {
      type: "rich_text",
      rich_text: [{ plain_text: "home" }],
    },
    Summary: {
      type: "rich_text",
      rich_text: [{ plain_text: "Landing copy managed in Notion." }],
    },
    "custom-front-matter": {
      type: "rich_text",
      rich_text: [{
        plain_text: [
          'footer_label: "Home"',
          'profile_name: "KIM YUSEOK"',
          'profile_handle: "namuori"',
          'profile_address: "Seoul, Korea"',
          'profile_url: "https://github.com/NAMUORI00"',
          "links:",
          '  - label: "Portfolio"',
          '    href: "https://namuori.net/"',
        ].join("\n"),
      }],
    },
    Tags: {
      type: "multi_select",
      multi_select: [{ name: "meta" }],
    },
  },
};

test("maps Notion page properties to Hugo post metadata", () => {
  const post = pageToPost(notionPage);

  assert.deepEqual(post, {
    notionId: "37ddcd44-779f-81ca-b0c8-ff017ae62cc1",
    title: "Notion publishing smoke test",
    status: "Published",
    slug: "notion-publishing-smoke-test",
    date: "2026-06-12",
    category: "운영 노트",
    subcategories: [],
    tags: ["notion", "workflow"],
    summary: "Notion CMS smoke test.",
    cover: "",
    canonical: "",
    comments: true,
  });
});

test("exports optional Notion demo video and its caption together", () => {
  const post = pageToPost({ ...notionPage, properties: {
    ...notionPage.properties,
    "시연 영상": { type: "url", url: "https://example.com/demo.mp4" },
    "시연 설명": { type: "rich_text", rich_text: [{ plain_text: "예제 계정을 확인한다." }] },
  } });
  const doc = buildPostDocument(post, "본문");
  assert.match(doc, /demo_url: "https:\/\/example\.com\/demo\.mp4"/);
  assert.match(doc, /demo_caption: "예제 계정을 확인한다\."/);
  assert.doesNotMatch(buildPostDocument(pageToPost(notionPage), "본문"), /demo_url|demo_caption/);
});

test("maps B-schema Posts DB columns to Hugo post metadata", () => {
  const postPage = {
    id: "post-b-schema",
    properties: {
      Title: {
        type: "title",
        title: [{ plain_text: "B schema post" }],
      },
      Status: { type: "select", select: { name: "Published" } },
      Slug: {
        type: "rich_text",
        rich_text: [{ plain_text: "b-schema-post" }],
      },
      PublishedAt: { type: "date", date: { start: "2026-07-06" } },
      Category: { type: "select", select: { name: "운영 노트" } },
      "하위 카테고리": { type: "multi_select", multi_select: [{ name: "설치" }, { name: "장치 관리" }] },
      Tags: {
        type: "multi_select",
        multi_select: [{ name: "notion" }, { name: "schema" }],
      },
      Excerpt: {
        type: "rich_text",
        rich_text: [{ plain_text: "B schema excerpt." }],
      },
      CanonicalUrl: { type: "url", url: "https://blog.namuori.net/posts/b-schema-post/" },
      CommentsEnabled: { type: "checkbox", checkbox: false },
      Featured: { type: "checkbox", checkbox: true },
      Series: {
        type: "rich_text",
        rich_text: [{ plain_text: "CMS notes" }],
      },
    },
  };

  const post = pageToPost(postPage, POST_DB_PROPERTIES);

  assert.deepEqual(post, {
    notionId: "post-b-schema",
    title: "B schema post",
    status: "Published",
    slug: "b-schema-post",
    date: "2026-07-06",
    category: "운영 노트",
    subcategories: ["설치", "장치 관리"],
    tags: ["notion", "schema"],
    summary: "B schema excerpt.",
    cover: "",
    canonical: "https://blog.namuori.net/posts/b-schema-post/",
    comments: false,
  });
  assert.match(buildPostDocument(post, "Body."), /subcategories:\n  - "설치"\n  - "장치 관리"/);
});

test("renders Hugo frontmatter without allowing Markdown edits to become source of truth", () => {
  const post = pageToPost(notionPage);
  const document = buildPostDocument(post, "Body with math:\n\n$$E = mc^2$$\n");

  assert.match(document, /^---\n/);
  assert.match(document, /title: "Notion publishing smoke test"/);
  assert.match(document, /slug: "notion-publishing-smoke-test"/);
  assert.match(document, /categories:\n  - "운영 노트"/);
  assert.match(document, /tags:\n  - "notion"\n  - "workflow"/);
  assert.match(document, /comments: true/);
  assert.match(document, /notion_id: "37ddcd44-779f-81ca-b0c8-ff017ae62cc1"/);
  assert.match(document, /generated_by: "notion"/);
  assert.match(document, /math: true/);
});

test("maps Notion page records to static page metadata", () => {
  assert.equal(isStaticPageRecord(notionStaticPage), true);

  const staticPage = pageToStaticPage(notionStaticPage);
  assert.deepEqual(staticPage, {
    notionId: "47ddcd44-779f-81ca-b0c8-ff017ae62cc2",
    title: "Home README",
    status: "Published",
    slug: "home",
    date: "",
    tags: ["meta"],
    summary: "Landing copy managed in Notion.",
    comments: false,
    customFrontMatter: [
      'footer_label: "Home"',
      'profile_name: "KIM YUSEOK"',
      'profile_handle: "namuori"',
      'profile_address: "Seoul, Korea"',
      'profile_url: "https://github.com/NAMUORI00"',
      "links:",
      '  - label: "Portfolio"',
      '    href: "https://namuori.net/"',
    ].join("\n"),
  });
});

test("maps split Site DB Meta column to static page frontmatter", () => {
  const splitSitePage = {
    ...notionStaticPage,
    properties: {
      Title: notionStaticPage.properties.Title,
      Status: notionStaticPage.properties.Status,
      Slug: notionStaticPage.properties.Slug,
      Summary: notionStaticPage.properties.Summary,
      Meta: {
        type: "rich_text",
        rich_text: [{ plain_text: 'footer_label: "Home"\nprofile_name: "KIM YUSEOK"' }],
      },
    },
  };

  const staticPage = pageToStaticPage(splitSitePage);

  assert.equal(staticPage.date, "");
  assert.deepEqual(staticPage.tags, []);
  assert.equal(staticPage.comments, false);
  assert.equal(staticPage.customFrontMatter, 'footer_label: "Home"\nprofile_name: "KIM YUSEOK"');

  const document = buildStaticPageDocument(staticPage, "Body");
  assert.match(document, /tags: \[\]/);
});

test("maps B-schema Site DB profile columns to static page frontmatter", () => {
  const profilePage = {
    id: "site-profile-b-schema",
    properties: {
      Title: {
        type: "title",
        title: [{ plain_text: "Profile" }],
      },
      Status: { type: "select", select: { name: "Published" } },
      Key: {
        type: "rich_text",
        rich_text: [{ plain_text: "profile" }],
      },
      Kind: { type: "select", select: { name: "Profile" } },
      Slot: { type: "select", select: { name: "sidebar.profile" } },
      Label: {
        type: "rich_text",
        rich_text: [{ plain_text: "KIM YUSEOK" }],
      },
      Value: {
        type: "rich_text",
        rich_text: [{ plain_text: "World Calling" }],
      },
      URL: { type: "url", url: "https://github.com/NAMUORI00" },
      Order: { type: "number", number: 10 },
      IconKey: {
        type: "rich_text",
        rich_text: [{ plain_text: "profile" }],
      },
      Config: {
        type: "rich_text",
        rich_text: [{
          plain_text: [
            'profile_handle: "namuori"',
            'profile_address: "Seoul, Korea"',
            'profile_avatar: "https://avatars.githubusercontent.com/u/46620366?v=4"',
          ].join("\n"),
        }],
      },
    },
  };

  const staticPage = pageToStaticPage(profilePage, SITE_DB_PROPERTIES);

  assert.equal(staticPage.slug, "profile");
  assert.equal(staticPage.summary, "World Calling");
  assert.equal(
    staticPage.customFrontMatter,
    [
      'profile_name: "KIM YUSEOK"',
      'profile_url: "https://github.com/NAMUORI00"',
      'profile_handle: "namuori"',
      'profile_address: "Seoul, Korea"',
      'profile_avatar: "https://avatars.githubusercontent.com/u/46620366?v=4"',
    ].join("\n"),
  );
});

test("maps B-schema Site DB link rows into the links static page frontmatter", () => {
  const linksPage = {
    id: "site-links-page",
    properties: {
      Title: { type: "title", title: [{ plain_text: "Links" }] },
      Status: { type: "select", select: { name: "Published" } },
      Key: { type: "rich_text", rich_text: [{ plain_text: "links" }] },
      Kind: { type: "select", select: { name: "Page" } },
      Slot: { type: "select", select: { name: "sidebar.links" } },
      Label: { type: "rich_text", rich_text: [{ plain_text: "Links" }] },
      Value: { type: "rich_text", rich_text: [{ plain_text: "나무가든 프로필 링크" }] },
      URL: { type: "url", url: null },
      Order: { type: "number", number: 40 },
      IconKey: { type: "rich_text", rich_text: [{ plain_text: "link" }] },
      Config: { type: "rich_text", rich_text: [] },
    },
  };
  const portfolioLink = {
    id: "site-link-portfolio",
    properties: {
      Title: { type: "title", title: [{ plain_text: "Portfolio" }] },
      Status: { type: "select", select: { name: "Published" } },
      Key: { type: "rich_text", rich_text: [{ plain_text: "portfolio" }] },
      Kind: { type: "select", select: { name: "Link" } },
      Slot: { type: "select", select: { name: "sidebar.links" } },
      Label: { type: "rich_text", rich_text: [{ plain_text: "Portfolio" }] },
      Value: { type: "rich_text", rich_text: [{ plain_text: "namuori.net" }] },
      URL: { type: "url", url: "https://namuori.net/" },
      Order: { type: "number", number: 10 },
      IconKey: { type: "rich_text", rich_text: [{ plain_text: "portfolio" }] },
      Config: { type: "rich_text", rich_text: [] },
    },
  };

  const staticPage = pageToStaticPage(linksPage, SITE_DB_PROPERTIES, [portfolioLink]);

  assert.equal(
    staticPage.customFrontMatter,
    [
      "links:",
      '  - label: "Portfolio"',
      '    href: "https://namuori.net/"',
      '    note: "namuori.net"',
    ].join("\n"),
  );
});

test("renders Notion-managed static page frontmatter", () => {
  const staticPage = pageToStaticPage(notionStaticPage);
  const document = buildStaticPageDocument(staticPage, "Home body with math:\n\n$$a^2+b^2=c^2$$\n");

  assert.match(document, /^---\n/);
  assert.match(document, /title: "Home README"/);
  assert.match(document, /slug: "home"/);
  assert.match(document, /tags:\n  - "meta"/);
  assert.match(document, /comments: false/);
  assert.match(document, /notion_id: "47ddcd44-779f-81ca-b0c8-ff017ae62cc2"/);
  assert.match(document, /generated_by: "notion"/);
  assert.match(document, /footer_label: "Home"/);
  assert.match(document, /profile_name: "KIM YUSEOK"/);
  assert.match(document, /profile_handle: "namuori"/);
  assert.match(document, /profile_address: "Seoul, Korea"/);
  assert.match(document, /profile_url: "https:\/\/github\.com\/NAMUORI00"/);
  assert.match(document, /links:\n  - label: "Portfolio"\n    href: "https:\/\/namuori\.net\/"/);
  assert.match(document, /translationKey: "home"/);
  assert.match(document, /math: true/);
});

test("normalizes Notion custom frontmatter for managed legal profile and links pages", () => {
  assert.equal(
    normalizeCustomFrontMatter("---\nfooter_label: Privacy\n---\n"),
    "footer_label: Privacy",
  );
  assert.equal(
    normalizeCustomFrontMatter("title: Wrong\nprofile_address: Seoul\nnotion_id: fake"),
    "profile_address: Seoul",
  );
});

test("detects temporary Notion file URLs", () => {
  assert.equal(
    hasTemporaryNotionUrl("![image](https://secure.notion-static.com/image.png?X-Amz-Expires=3600)"),
    true,
  );
  assert.equal(hasTemporaryNotionUrl("![image](/images/notion/post/image.png)"), false);
});

test("rejects unsupported generated Notion artifacts", () => {
  assert.throws(
    () => assertNoUnsupportedGeneratedMarkdown("<video src=\"file://attachment\"></video>", "markdown"),
    /Unsupported Notion artifact remains/,
  );
});

test("allows supported media HTML but still rejects file:// artifacts", () => {
  assert.doesNotThrow(() =>
    assertNoUnsupportedGeneratedMarkdown(
      '<video controls src="/files/notion/post/file-1.mp4"></video>',
      "markdown",
    ),
  );
  assert.doesNotThrow(() =>
    assertNoUnsupportedGeneratedMarkdown(
      '<iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ"></iframe>',
      "markdown",
    ),
  );
  assert.throws(
    () => assertNoUnsupportedGeneratedMarkdown('<audio src="file://clip"></audio>', "markdown"),
    /Unsupported Notion artifact remains/,
  );
});

test("converts video provider URLs to embeddable player URLs", () => {
  assert.equal(
    toPlayerEmbedUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ"),
    "https://www.youtube.com/embed/dQw4w9WgXcQ",
  );
  assert.equal(
    toPlayerEmbedUrl("https://youtu.be/dQw4w9WgXcQ"),
    "https://www.youtube.com/embed/dQw4w9WgXcQ",
  );
  assert.equal(
    toPlayerEmbedUrl("https://www.youtube.com/shorts/dQw4w9WgXcQ"),
    "https://www.youtube.com/embed/dQw4w9WgXcQ",
  );
  assert.equal(
    toPlayerEmbedUrl("https://vimeo.com/76979871"),
    "https://player.vimeo.com/video/76979871",
  );
  assert.equal(toPlayerEmbedUrl("https://example.com/clip.mp4"), null);
});

test("renders YouTube/Vimeo embeds as responsive iframes", () => {
  const html = videoEmbedTag("https://www.youtube.com/embed/dQw4w9WgXcQ", "데모 영상");
  assert.match(html, /class="video-embed"/);
  assert.match(html, /<iframe src="https:\/\/www\.youtube\.com\/embed\/dQw4w9WgXcQ"/);
  assert.match(html, /allowfullscreen/);
  assert.match(html, /<figcaption>데모 영상<\/figcaption>/);
});

test("renders Notion-hosted uploads as native video players with the raw url", () => {
  const url = "https://prod-files-secure.s3.us-west-2.amazonaws.com/clip.mp4?X-Amz-Expires=3600";
  const html = videoFileTag(url, "");
  assert.match(html, /class="video-file"/);
  assert.ok(html.includes(`src="${url}"`));
  assert.ok(!html.includes("<figcaption>"));
});

test("mediaSrc proxies uploaded files but passes external URLs through", () => {
  const uploaded = {
    type: "file",
    file: { url: "https://prod-files-secure.s3.amazonaws.com/v.mp4?X-Amz-Expires=3600" },
  };
  const external = { type: "external", external: { url: "https://example.com/v.mp4" } };

  assert.equal(mediaSrc({ id: "11112222-3333-4444-5555-666677778888" }, uploaded, "proxy"), "/media/11112222-3333-4444-5555-666677778888");
  assert.equal(mediaSrc({ id: "x" }, external, "proxy"), "https://example.com/v.mp4");
  // Download mode keeps the real (temporary) URL so the asset can be downloaded.
  assert.match(mediaSrc({ id: "x" }, uploaded, "download"), /amazonaws\.com/);
});

test("fileLinkTag renders a download link", () => {
  assert.equal(
    fileLinkTag("/media/abc", "slides.pdf"),
    '<a class="file-attachment" href="/media/abc" download>slides.pdf</a>',
  );
});

test("fileAttachmentTag renders a download card with an extension badge", () => {
  const html = fileAttachmentTag("/files/notion/post/report.xlsx", "report.xlsx", "분기 보고서");
  assert.match(html, /class="file-figure"/);
  assert.match(html, /class="file-attachment"/);
  assert.ok(html.includes('href="/files/notion/post/report.xlsx"'));
  assert.match(html, /<span class="file-attachment-icon"[^>]*>XLSX<\/span>/);
  assert.match(html, /<span class="file-attachment-label">report\.xlsx<\/span>/);
  assert.match(html, /<figcaption>분기 보고서<\/figcaption>/);
});

test("pdfEmbedTag renders an inline preview plus a download fallback", () => {
  const url = "https://prod-files-secure.s3.us-west-2.amazonaws.com/slides.pdf?X-Amz-Expires=3600";
  const html = pdfEmbedTag(url, "발표 자료", "slides.pdf");
  assert.match(html, /class="pdf-embed"/);
  assert.match(html, /class="pdf-viewer-shell"/);
  assert.match(html, /class="pdf-viewer-bar"/);
  assert.match(html, /class="pdf-viewer-title">slides\.pdf<\/span>/);
  assert.match(html, /aria-label="PDF 미리보기: slides\.pdf"/);
  assert.match(html, /<object class="pdf-frame" data="[^"]+" type="application\/pdf">/);
  // Raw url is kept verbatim (in every occurrence) so the downloader can rewrite it.
  assert.ok(html.includes(`data="${url}"`));
  assert.ok(html.includes(`href="${url}"`));
  assert.match(html, /class="file-attachment file-attachment--pdf"/);
  assert.match(html, /<figcaption>발표 자료<\/figcaption>/);
});

test("bookmarkTag renders a link card with caption and hostname", () => {
  const withCaption = bookmarkTag("https://www.example.com/article?ref=1", "좋은 글");
  assert.match(withCaption, /class="bookmark-card"/);
  assert.ok(withCaption.includes('href="https://www.example.com/article?ref=1"'));
  assert.match(withCaption, /<span class="bookmark-title">좋은 글<\/span>/);
  assert.match(withCaption, /<span class="bookmark-host">example\.com<\/span>/);
  // Falls back to the hostname as the title when there is no caption.
  const noCaption = bookmarkTag("https://blog.namuori.net/posts/x", "");
  assert.match(noCaption, /<span class="bookmark-title">blog\.namuori\.net<\/span>/);
});

test("isTweetUrl matches twitter.com and x.com status links only", () => {
  assert.ok(isTweetUrl("https://twitter.com/jack/status/20"));
  assert.ok(isTweetUrl("https://x.com/Interior/status/1234567890123456789"));
  assert.ok(isTweetUrl("http://mobile.twitter.com/a/status/42"));
  assert.ok(!isTweetUrl("https://twitter.com/jack"));
  assert.ok(!isTweetUrl("https://example.com/x/status/1"));
  assert.ok(!isTweetUrl(""));
});

test("tweetTag renders a twitter-tweet blockquote, normalizing http→https and x.com", () => {
  const html = tweetTag("http://x.com/Interior/status/463440424141459456", "백악관 트윗");
  assert.match(html, /class="tweet-embed"/);
  assert.match(html, /data-tweet-url="https:\/\/x\.com\/Interior\/status\/463440424141459456"/);
  assert.match(html, /<blockquote class="twitter-tweet" data-theme="light" data-dnt="true">/);
  assert.ok(html.includes('href="https://x.com/Interior/status/463440424141459456"'));
  assert.match(html, /<figcaption>백악관 트윗<\/figcaption>/);
});

test("mermaidTag wraps the diagram source in a pre.mermaid block", () => {
  const html = mermaidTag("graph TD\n  A[Start] --> B{OK?}\n\n  B --> C[Done]");
  assert.match(html, /^<pre class="mermaid">/);
  // Angle brackets escaped for valid HTML; blank lines collapsed.
  assert.ok(html.includes("B{OK?}"));
  assert.ok(!html.includes("\n\n"));
  assert.ok(html.includes("--&gt;"));
});

test("collectRemoteMarkdownAssets self-hosts pdf/file attachment urls in download mode", () => {
  const url = "https://prod-files-secure.s3.us-west-2.amazonaws.com/slides.pdf?X-Amz-Expires=3600";
  const markdown = pdfEmbedTag(url, "", "slides.pdf");
  const assets = collectRemoteMarkdownAssets(markdown, "download");
  assert.ok(assets.some((a) => a.url === url && a.kind === "file"));
  // Proxy mode emits /media/<id> links and must not try to download anything here.
  assert.deepEqual(collectRemoteMarkdownAssets(markdown, "proxy"), []);
});

test("names asset folders without spaces so Markdown image links stay valid", () => {
  assert.equal(assetDirName("2026년 6월 15일"), "2026년-6월-15일");
  assert.equal(assetDirName("notion-publishing-smoke-test"), "notion-publishing-smoke-test");
});

test("rewrites remote Markdown images to generated local paths", () => {
  const markdown = "![diagram](https://secure.notion-static.com/diagram.png?X-Amz-Expires=3600)";
  const rewritten = rewriteMarkdownImageUrls(markdown, new Map([
    [
      "https://secure.notion-static.com/diagram.png?X-Amz-Expires=3600",
      "/images/notion/notion-publishing-smoke-test/diagram.png",
    ],
  ]));

  assert.equal(
    rewritten,
    "![diagram](/images/notion/notion-publishing-smoke-test/diagram.png)",
  );
});

test("rewrites temporary Notion file links to generated local paths", () => {
  const markdown = [
    "![diagram](https://secure.notion-static.com/diagram.png?X-Amz-Expires=3600)",
    "[slides.pdf](https://prod-files-secure.s3.us-west-2.amazonaws.com/slides.pdf?X-Amz-Expires=3600)",
  ].join("\n");

  const rewritten = rewriteMarkdownAssetUrls(markdown, new Map([
    [
      "https://secure.notion-static.com/diagram.png?X-Amz-Expires=3600",
      "/images/notion/notion-publishing-smoke-test/diagram.png",
    ],
    [
      "https://prod-files-secure.s3.us-west-2.amazonaws.com/slides.pdf?X-Amz-Expires=3600",
      "/files/notion/notion-publishing-smoke-test/slides.pdf",
    ],
  ]));

  assert.equal(
    rewritten,
    [
      "![diagram](/images/notion/notion-publishing-smoke-test/diagram.png)",
      "[slides.pdf](/files/notion/notion-publishing-smoke-test/slides.pdf)",
    ].join("\n"),
  );
});

test("full rebuild removes generated posts and Notion images only", async () => {
  const root = await mkdtemp(join(tmpdir(), "yskim-blog-notion-"));
  await mkdir(join(root, "content", "posts", "old"), { recursive: true });
  await mkdir(join(root, "content", "pages"), { recursive: true });
  await mkdir(join(root, "static", "images", "notion", "old"), { recursive: true });
  await mkdir(join(root, "static", "files", "notion", "old"), { recursive: true });
  await mkdir(join(root, "static", "images", "manual"), { recursive: true });
  await writeFile(join(root, "content", "posts", "old", "stale.md"), "stale", "utf8");
  await writeFile(join(root, "content", "pages", "about.md"), "about", "utf8");
  await writeFile(join(root, "content", "pages", "home.md"), "---\ngenerated_by: \"notion\"\n---\nold", "utf8");
  await writeFile(join(root, "static", "images", "notion", "old", "stale.png"), "image", "utf8");
  await writeFile(join(root, "static", "files", "notion", "old", "stale.pdf"), "file", "utf8");
  await writeFile(join(root, "static", "images", "manual", "keep.png"), "image", "utf8");

  await prepareGeneratedContent(root);

  assert.equal(existsSync(join(root, "content", "posts", "old", "stale.md")), false);
  assert.equal(existsSync(join(root, "content", "pages", "home.md")), false);
  assert.equal(existsSync(join(root, "static", "images", "notion", "old", "stale.png")), false);
  assert.equal(existsSync(join(root, "static", "files", "notion", "old", "stale.pdf")), false);
  assert.equal(await readFile(join(root, "content", "pages", "about.md"), "utf8"), "about");
  assert.equal(await readFile(join(root, "static", "images", "manual", "keep.png"), "utf8"), "image");
});

test("queries the current Notion data source API after resolving the database id", async () => {
  const calls = [];
  const notion = {
    databases: {
      retrieve: async (request) => {
        calls.push({ type: "retrieve", request });
        return {
          data_sources: [{ id: "7c47a75e-f37b-4345-a370-7bbbfb19d666" }],
        };
      },
    },
    dataSources: {
      query: async (request) => {
        calls.push({ type: "query", request });
        return {
          results: [{ object: "page", id: "page-1" }],
          has_more: false,
          next_cursor: null,
        };
      },
    },
  };

  const pages = await queryPublishedPages(
    notion,
    "2e8cf325-d81c-4acd-b302-800e2dcfc4df",
    { status: "Status", date: "Date" },
    "Ready",
  );

  assert.deepEqual(pages, [{ object: "page", id: "page-1" }]);
  assert.deepEqual(calls, [
    {
      type: "retrieve",
      request: { database_id: "2e8cf325-d81c-4acd-b302-800e2dcfc4df" },
    },
    {
      type: "query",
      request: {
        data_source_id: "7c47a75e-f37b-4345-a370-7bbbfb19d666",
        filter: {
          property: "Status",
          select: {
            equals: "Ready",
          },
        },
        sorts: [
          {
            property: "Date",
            direction: "descending",
          },
        ],
        page_size: 100,
        start_cursor: undefined,
      },
    },
  ]);
});

test("queries split Site DB records without requiring a Date sort property", async () => {
  const calls = [];
  const notion = {
    databases: {
      retrieve: async (request) => {
        calls.push({ type: "retrieve", request });
        return { data_sources: [{ id: "site-data-source" }] };
      },
    },
    dataSources: {
      query: async (request) => {
        calls.push({ type: "query", request });
        return { results: [], has_more: false, next_cursor: null };
      },
    },
  };

  await queryPublishedPages(notion, "site-db", { status: "Status", date: "" }, "Published");

  assert.deepEqual(calls[1], {
    type: "query",
    request: {
      data_source_id: "site-data-source",
      filter: {
        property: "Status",
        select: {
          equals: "Published",
        },
      },
      page_size: 100,
      start_cursor: undefined,
    },
  });
});

test("resolves only split Notion database variables", () => {
  assert.deepEqual(
    resolveNotionSourceConfig({}, {
      NOTION_DATABASE_ID: "legacy-db",
      NOTION_POSTS_DATABASE_ID: "posts-db",
      NOTION_SITE_DATABASE_ID: "site-db",
    }),
    {
      mode: "split",
      postsDatabaseId: "posts-db",
      siteDatabaseId: "site-db",
    },
  );
});

test("rejects legacy-only Notion database settings", () => {
  assert.throws(
    () => resolveNotionSourceConfig({}, { NOTION_DATABASE_ID: "legacy-db" }),
    /NOTION_POSTS_DATABASE_ID and NOTION_SITE_DATABASE_ID/,
  );
});

test("converts an empty Notion page to an empty Markdown body", async () => {
  const n2m = {
    pageToMarkdown: async () => [],
    toMarkdownString: () => ({}),
  };

  assert.equal(await convertPageToMarkdown(n2m, "empty-page"), "");
});
