import members from "./legacy-category-members.json" with { type: "json" };
import { categoryUrl, cleanTerms, pageHref, paginate } from "./taxonomy.mjs";

export function legacyArchivePages(taxonomy, previous = members) {
  const current = new Set(taxonomy.categories
    .flatMap((category) => [category, ...category.children])
    .filter((view) => view.url)
    .flatMap((view) => paginate(view.posts).map((_, index) => pageHref(view.url, index + 1))));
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
      const isParent = view.url === parent.url;
      // Five per page is the published archive contract; current list sizes may change.
      const chunks = paginate(view.posts, 5);
      for (const [index, posts] of chunks.entries()) {
        const page = index + 1;
        const url = pageHref(view.url, page);
        if (current.has(url)) continue;
        result.push({
          path: url.slice("/categories/".length, -1),
          title: isParent ? label : view.label, parent: isParent ? undefined : parent,
          base: view.url, total: view.posts.length, views, page, pages: chunks.length, posts,
        });
      }
    }
  }
  return result;
}
