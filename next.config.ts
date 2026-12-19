import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The Android app file: make phones treat it as an app to install, not a zip.
  async headers() {
    return [
      {
        // The notification worker: always check for a newer version.
        source: "/sw.js",
        headers: [{ key: "Cache-Control", value: "no-cache" }],
      },
      {
        source: "/download/:file*.apk",
        headers: [
          { key: "Content-Type", value: "application/vnd.android.package-archive" },
          { key: "Content-Disposition", value: 'attachment; filename="Paynest.apk"' },
          { key: "Cache-Control", value: "public, max-age=3600" },
        ],
      },
    ];
  },
  experimental: {
    // Keep pages you just saw for 30 seconds, so swiping back and forth is
    // instant. Any change you make clears this straight away.
    staleTimes: { dynamic: 30 },
  },
};

export default nextConfig;
