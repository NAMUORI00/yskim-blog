export type SearchItem = {
  title: string;
  slug: string;
  href: string;
  summary: string;
  date: string;
  categories: string[];
  subcategories: string[];
  tags: string[];
};

let indexRequest: Promise<SearchItem[]> | undefined;

function isSearchItem(item: unknown): item is SearchItem {
  if (!item || typeof item !== "object") return false;
  const row = item as Record<string, unknown>;
  return ["title", "slug", "summary", "date"].every((key) => typeof row[key] === "string")
    && typeof row.href === "string" && row.href.startsWith("/posts/")
    && ["categories", "subcategories", "tags"].every((key) =>
      Array.isArray(row[key]) && row[key].every((value: unknown) => typeof value === "string"));
}

/** All search controls on a page share one request. A failed load can be retried. */
export function loadSearchIndex(): Promise<SearchItem[]> {
  if (!indexRequest) {
    indexRequest = fetch("/search/index.json", { cache: "no-cache" })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Search index returned HTTP ${response.status}`);
        const items = await response.json();
        if (!Array.isArray(items) || !items.every(isSearchItem)) throw new Error("Invalid search index");
        return items;
      })
      .catch((error) => {
        indexRequest = undefined;
        throw error;
      });
  }
  return indexRequest;
}

function normalize(text: string) {
  return text.normalize("NFC").toLocaleLowerCase("ko-KR");
}

function searchPhrase(query: string) {
  let text = query.trim();
  // A shared link can contain a host, encoded Korean, or a fragment.
  if (/^(?:https?:\/\/[^/]+)?\/posts\//i.test(text)) {
    text = text.replace(/^https?:\/\/[^/]+/i, "").split(/[?#]/, 1)[0];
    try { text = decodeURI(text); } catch { /* Match incomplete pasted URLs literally. */ }
  }
  return normalize(text);
}

/** Match the phrase across all indexed fields, preserving publication order. */
export function searchPosts(items: SearchItem[], query: string): SearchItem[] {
  const phrase = searchPhrase(query);
  if (!phrase) return items;
  return items.filter((item) => {
    const text = normalize([item.title, item.slug, item.href, item.summary, item.date,
      ...item.categories, ...item.subcategories, ...item.tags].join(" "));
    return text.includes(phrase);
  });
}
