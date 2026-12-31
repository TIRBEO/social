import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    agentUpgrade: "security",
  },
  turbopack: {
    root: path.resolve(__dirname),
  },
  // Transpile workspace TSX packages consumed from source.
  transpilePackages: ["@tirbeo/design-tokens"],
  // Next's dev server 403s chunk requests from non-localhost origins;
  // this lets phones/other LAN devices hydrate.
  allowedDevOrigins: ["192.168.1.84", "192.168.1.66"],
};

export default nextConfig;
