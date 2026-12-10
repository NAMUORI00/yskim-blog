// @ts-check
import { defineConfig } from "astro/config";
import { unified } from "@astrojs/markdown-remark";
import svelte from "@astrojs/svelte";
import sitemap from "@astrojs/sitemap";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { legacySitemap } from "./src/lib/legacy-sitemap.mjs";
import { notionFigures } from "./src/lib/notion-figures.mjs";

const legacy = legacySitemap();

// https://astro.build/config
export default defineConfig({
  site: "https://blog.namuori.net",
  // Reuse the existing Hugo static directory so Notion-generated assets
  // (/images/notion, /files/notion) and shared css/js keep their URLs.
  publicDir: "./static",
  // Match the previous Hugo URLs (/posts/<slug>/, /pages/<slug>/).
  trailingSlash: "always",
  build: {
    format: "directory",
  },
  integrations: [svelte(), legacy.integration, sitemap({ filter: legacy.filter })],
  markdown: {
    // Notion video/audio/iframe blocks are emitted as raw HTML and must render.
    // Astro preserves raw HTML in Markdown by default.
    processor: unified({
      smartypants: false,
      remarkPlugins: [remarkMath],
      rehypePlugins: [rehypeKatex, notionFigures],
    }),
  },
});
