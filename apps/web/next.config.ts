import type { NextConfig } from "next";
import path from "node:path";
const nextConfig: NextConfig = {
  transpilePackages: ["@contractor-audit/shared", "@contractor-audit/audit-core", "@contractor-audit/database"],
  webpack(config) {
    config.resolve.alias = {
      ...config.resolve.alias,
      "@contractor-audit/shared": path.resolve(process.cwd(), "../../packages/shared/dist/index.js"),
      "@contractor-audit/audit-core": path.resolve(process.cwd(), "../../packages/audit-core/dist/index.js"),
      "@contractor-audit/database": path.resolve(process.cwd(), "../../packages/database/dist/index.js")
    };
    return config;
  }
};
export default nextConfig;
