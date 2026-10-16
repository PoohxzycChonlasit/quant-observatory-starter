import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  distDir: process.env.NODE_ENV === "development" ? ".next-qo-dev" : ".next-qo-full-web",
  generateBuildId: async () => {
    const buildId = process.env.QO_BUILD_ID;
    if (!buildId || !/^[0-9a-f-]{36}$/i.test(buildId)) {
      throw new Error("The local production build requires a verified QO_BUILD_ID from scripts/qo-local.mjs.");
    }
    return buildId;
  },
};

export default nextConfig;
