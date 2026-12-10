import type { APIRoute } from "astro";
import type { SearchItem } from "../../lib/post-search";
import { getTaxonomy } from "../../lib/posts";
import { UNCATEGORIZED_ID } from "../../lib/taxonomy.mjs";

export const GET: APIRoute = async () => {
  const taxonomy = await getTaxonomy();
  const items: SearchItem[] = taxonomy.posts.map((post) => ({
    title: post.title,
    slug: post.slug,
    href: post.url,
    summary: post.summary,
    date: post.date.toISOString().slice(0, 10),
    categories: post.categoryIds.filter((id) => id !== UNCATEGORIZED_ID).map((id) => taxonomy.categoryById.get(id)!.label),
    subcategories: post.childCategories.map((child) => child.label),
    tags: post.tagIds.map((id) => taxonomy.tagById.get(id)!.label),
  }));
  return Response.json(items);
};
