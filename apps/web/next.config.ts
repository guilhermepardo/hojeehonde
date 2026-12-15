import type { NextConfig } from "next";

import { API_URL } from "./app/lib/api-url";

const nextConfig: NextConfig = {
  /* config options here */
  allowedDevOrigins: [ process.env.NEXT_LOCALHOST ?? 'localhost' ],
  cacheComponents: true,
  partialPrefetching: true,
  // A API fica na mesma origem do site: sem CORS, e o cookie de sessão é próprio do domínio.
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${API_URL}/:path*`,
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
