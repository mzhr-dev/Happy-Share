import type { MetadataRoute } from "next";

// Lets people "install" Hisaab on their phone's home screen like an app.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Hisaab: shared expenses",
    short_name: "Hisaab",
    description: "Track shared expenses and settle up with the fewest payments.",
    start_url: "/groups",
    display: "standalone",
    background_color: "#f5f3ee",
    theme_color: "#047857",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
