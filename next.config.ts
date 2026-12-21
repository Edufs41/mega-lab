import type { NextConfig } from "next";

/**
 * Export estático para GitHub Pages.
 *
 * No GitHub Pages de projeto o site fica em https://<user>.github.io/mega-lab/,
 * então o workflow de deploy define BASE_PATH=/mega-lab. Localmente (dev/build)
 * BASE_PATH fica vazio e o site roda na raiz (http://localhost:3000).
 */
const basePath = process.env.BASE_PATH ?? "";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  basePath: basePath || undefined,
  images: { unoptimized: true },
};

export default nextConfig;
