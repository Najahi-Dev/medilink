import type { MetadataRoute } from "next";

// Web app manifest (Add to Home Screen / install). Icons come from MediLink_logo/04-icons.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MediLink",
    short_name: "MediLink",
    description: "Find a doctor and book an in-clinic or video appointment in minutes.",
    start_url: "/",
    display: "standalone",
    background_color: "#f8fafc",
    theme_color: "#0369a1",
    icons: [
      { src: "/brand/medilink-app-icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/brand/medilink-app-icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/brand/medilink-app-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
