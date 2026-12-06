import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Type checking runs through `npm run typecheck` (TypeScript 7), which covers app/ and lib/.
  typescript: { ignoreBuildErrors: true },
};

export default nextConfig;
