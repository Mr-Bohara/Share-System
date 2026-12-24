import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "BeatSync Plus",
    short_name: "BeatSync+",
    description:
      "Turn every device into one synchronized player. Share a room, queue YouTube videos, and listen or watch together in sync.",
    start_url: "/",
    display: "standalone",
    background_color: "#0B0B0D",
    theme_color: "#0B0B0D",
    icons: [
      {
        src: "/logo.png",
        sizes: "200x200",
        type: "image/png",
      },
    ],
  };
}
