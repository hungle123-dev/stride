import type { CategoryNode } from "./types";

/**
 * Category URLs are one flat, readable segment built from the tree path (SRS PLP-10):
 * "nam/giay/chay-bo" → "/nam-giay-chay-bo".
 */
export function categoryUrlKey(path: string): string {
  return path.replaceAll("/", "-");
}

export function categoryHref(node: Pick<CategoryNode, "path">): string {
  return `/${categoryUrlKey(node.path)}`;
}

/** Finds the category for a URL key and returns it with its ancestors (root first), for breadcrumbs. */
export function findCategoryTrail(tree: CategoryNode[], urlKey: string): CategoryNode[] | undefined {
  for (const node of tree) {
    if (categoryUrlKey(node.path) === urlKey) return [node];
    const below = findCategoryTrail(node.children, urlKey);
    if (below) return [node, ...below];
  }
  return undefined;
}
