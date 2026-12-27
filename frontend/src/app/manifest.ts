import type { MetadataRoute } from "next";

// Served at /manifest.webmanifest — what a phone reads when installing the app.
export default function manifest(): MetadataRoute.Manifest {
  const icon = (size: number, file = `icon-${size}.png`) => ({ src: `/${file}`, sizes: `${size}x${size}`, type: "image/png" });

  return {
    name: "Dhrubik — BCS Preliminary Practice",
    short_name: "Dhrubik",
    description:
      "BCS Preliminary practice: timed mocks, quick runs, a Mistake Vault and a study plan built from your results.",
    id: "/",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    lang: "en",
    background_color: "#f6f6f2",
    theme_color: "#f6f6f2",
    icons: [
      // any: used as drawn. maskable: the launcher crops it to its own shape.
      { ...icon(192), purpose: "any" },
      { ...icon(512), purpose: "any" },
      { ...icon(192, "icon-maskable-192.png"), purpose: "maskable" },
      { ...icon(512, "icon-maskable-512.png"), purpose: "maskable" },
      // Android "themed icons": a single-colour layer the launcher tints.
      { ...icon(192, "icon-monochrome-192.png"), purpose: "monochrome" },
      { ...icon(512, "icon-monochrome-512.png"), purpose: "monochrome" },
    ],
    shortcuts: [
      { name: "Full Mock", url: "/dashboard", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
      { name: "Mistake Vault", url: "/mistake-vault", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
