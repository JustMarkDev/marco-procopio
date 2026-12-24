import { varlockNextConfigPlugin } from "@varlock/nextjs-integration/plugin";
import type { NextConfig } from "next";

import { ITALIAN, PAGE } from "./language";

const withVarlock = varlockNextConfigPlugin();

const nextConfig: NextConfig = {
  typedRoutes: true,
  poweredByHeader: false,
  devIndicators: false,
  allowedDevOrigins: ["192.168.*.*"],
  reactCompiler: true,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**.trakt.tv" },
      { protocol: "https", hostname: "**.mzstatic.com" },
    ],
    minimumCacheTTL: 60 * 60 * 24 * 31,
  },
  experimental: { inlineCss: true },
  rewrites: async () => ({
    beforeFiles: [
      { source: PAGE, has: [ITALIAN], destination: "/it/:path" },
      { source: PAGE, missing: [ITALIAN], destination: "/en/:path" },
      { source: "/", has: [ITALIAN], destination: "/it" },
      { source: "/", missing: [ITALIAN], destination: "/en" },
    ],
    afterFiles: [{ source: "/favicon.ico", destination: "/icon.png" }],
    fallback: [],
  }),
  redirects: async () => [
    { source: "/it", destination: "/", permanent: true },
    { source: "/it/:path*", destination: "/:path*", permanent: true },
    { source: "/work/:path*", destination: "/", permanent: false },
    { source: "/about", destination: "/", permanent: false },
    { source: "/redesign", destination: "/", permanent: true },
    { source: "/redesign/:path*", destination: "/:path*", permanent: true },
  ],
};

export default withVarlock(nextConfig);
