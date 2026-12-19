import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Keep pages you just saw for 30 seconds, so swiping back and forth is
    // instant. Any change you make clears this straight away.
    staleTimes: { dynamic: 30 },
  },
};

export default nextConfig;
