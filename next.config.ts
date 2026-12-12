import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Statements are always read live from Solana and CoinGecko, so nothing here is cached.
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
