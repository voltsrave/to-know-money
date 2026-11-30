import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "To Know Money",
    short_name: "จดเงิน",
    description: "จดรายรับรายจ่ายส่วนตัว",
    start_url: "/",
    display: "standalone",
    background_color: "#ece6d8",
    theme_color: "#ece6d8",
    lang: "th",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
