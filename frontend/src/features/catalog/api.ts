import "server-only";

import { cacheLife } from "next/cache";
import { api, unwrap } from "@/shared/api/http";
import type { CategoryNode } from "./types";

/** Category tree for the menu and category pages (NAV-03, NAV-04). Same for every visitor, refreshed every few minutes. */
export async function getCategoryTree(): Promise<CategoryNode[]> {
  "use cache";
  cacheLife("minutes");
  return unwrap(api.GET("/categories/tree"));
}
