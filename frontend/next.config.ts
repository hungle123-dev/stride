import type { NextConfig } from "next";

// Where the Next.js server reaches the Spring Boot API (server-side rendering and the dev proxy).
// In Docker Compose this is http://api:8080; in production the browser reaches /api through Nginx instead.
const apiOrigin = process.env.API_INTERNAL_URL ?? "http://localhost:8080";

const nextConfig: NextConfig = {
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // Local dev without Nginx: the browser calls /api on :3000 and Next.js forwards it to the API.
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiOrigin}/api/:path*` }];
  },
};

export default nextConfig;
