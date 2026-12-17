import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Type checking runs through `npm run typecheck` (TypeScript 7), which covers app/ and lib/.
  typescript: { ignoreBuildErrors: true },
  devIndicators: false,
  // /proto/brief-dark reads app/globals.css at request time (its dark roles); include it in that route's serverless bundle.
  // Delete with the proto.
  outputFileTracingIncludes: { "/proto/brief-dark": ["./app/globals.css"] },
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
