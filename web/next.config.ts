import type { NextConfig } from "next";

const apiBaseUrl = (
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000/api/v1"
).replace(/\/+$/, "");
const apiUrl = new URL(apiBaseUrl);
const apiBasePath = apiUrl.pathname.replace(/\/+$/, "");

const nextConfig: NextConfig = {
  allowedDevOrigins: ["172.23.80.1"],
  async rewrites() {
    return [
      {
        source: "/api/v1/:path*",
        destination: `${apiUrl.origin}${apiBasePath}/:path*`,
      },
      {
        source: "/uploads/:path*",
        destination: `${apiUrl.origin}/uploads/:path*`,
      },
    ];
  },
};

export default nextConfig;
