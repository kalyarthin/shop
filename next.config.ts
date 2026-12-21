import type { NextConfig } from "next";

const isAdminProcess = process.argv.includes("3001") || process.env.APP_SURFACE === "admin";

const nextConfig: NextConfig = {
  distDir: isAdminProcess ? ".next-admin" : ".next",
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
