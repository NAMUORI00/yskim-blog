import members from "./legacy-category-members.json" with { type: "json" };
import { categoryUrl, cleanTerms, pageHref, paginate } from "./taxonomy.mjs";

// These eight namespaces were retired together. The ninth category, 일상과 취미,
// kept its public URLs and is served by the regular, live category routes.
const retired = new Set(Object.keys(members).map(categoryUrl));

export function isLegacyCategoryUrl(url) {
  const path = decodeURIComponent(new URL(url).pathname);
  const components = path.split("/");
  return components[1] === "categories" && retired.has("/categories/" + components[2] + "/");
}

export function legacyArchivePages(taxonomy, previous = members) {
  const current = new Set(taxonomy.categories.flatMap((c) => [c.url, ...c.children.map((s) => s.url)]));
  const result = [];
  for (const [label, membership] of Object.entries(previous)) {
    const parent = { label, url: categoryUrl(label) };
    const posts = [];
    const children = new Map();
    for (const [slug, ...labels] of membership) {
      if (!taxonomy.bySlug.has(slug)) continue;
      posts.push(slug);
      for (const {label: name, slug: childSlug} of cleanTerms(labels)) {
        if (!children.has(childSlug)) {
          children.set(childSlug, {label: name, url: parent.url + "sub/" + childSlug + "/", posts: []});
        }
        children.get(childSlug).posts.push(slug);
      }
    }
    if (!posts.length) continue;
    const views = [{label: "전체", url: parent.url, posts}, ...[...children.values()].sort((a,b) => a.label.localeCompare(b.label,"ko"))];
    for (const view of views) {
      if (current.has(view.url)) continue;
      const isParent = view.url === parent.url;
      // Five per page is the published archive contract; current list sizes may change.
      const chunks = paginate(view.posts, 5);
      for (const [index, posts] of chunks.entries()) {
        const page = index + 1;
        result.push({
          path: pageHref(view.url, page).slice("/categories/".length, -1),
          title: isParent ? label : view.label, parent: isParent ? undefined : parent,
          base: view.url, total: view.posts.length, views, page, pages: chunks.length, posts,
        });
      }
    }
  }
  return result;
}
