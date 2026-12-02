import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "TradeERP — مدیریت تجارت",
    short_name: "TradeERP",
    description: "Import / export trade management",
    start_url: "/",
    display: "standalone",
    background_color: "#f3eee4",
    theme_color: "#0b2340",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
