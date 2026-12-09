/** Mirrors CategoryNodeResponse of the API. Will be generated from OpenAPI once the API grows (M2). */
export type CategoryNode = {
  id: string;
  slug: string;
  name: string;
  path: string;
  children: CategoryNode[];
};
