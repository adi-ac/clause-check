import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Type checking runs through `npm run typecheck` (TypeScript 7), which covers app/ and lib/.
  typescript: { ignoreBuildErrors: true },
  devIndicators: false,
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
