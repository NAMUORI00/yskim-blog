import { relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

// Run before the sitemap integration. Astro identifies the static output files
// produced by each route, including directories with a name reused in Notion.
export function legacySitemap() {
  const legacy = new Set();
  return {
    integration: {
      name: "collect-legacy-category-paths",
      hooks: {
        "astro:build:done"({ dir, assets }) {
          legacy.clear();
          for (const file of assets.get("/categories/[...previous]") ?? []) {
            const path = relative(fileURLToPath(dir), fileURLToPath(file)).split(sep).join("/");
            legacy.add("/" + path.replace(/index\.html$/, ""));
          }
        },
      },
    },
    filter: (url) => !legacy.has(decodeURIComponent(new URL(url).pathname)),
  };
}
