import type { NextConfig } from "next";
const config: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  ...(process.env.NODE_ENV === "development"
    ? {
        async rewrites() {
          return [
            {
              source: "/api/bank/:path*",
              destination: "http://127.0.0.1:4318/api/bank/:path*",
            },
          ];
        },
      }
    : {}),
};
export default config;
