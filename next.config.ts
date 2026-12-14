import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Docker builds use the self-contained server output (see Dockerfile).
  output: process.env.BUILD_STANDALONE === "1" ? "standalone" : undefined,
  // Single-user app: every page reads per-request data (session + SQLite),
  // so Cache Components is left off and pages render dynamically.
  serverExternalPackages: ["better-sqlite3", "@node-rs/argon2"],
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
