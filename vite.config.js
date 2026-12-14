import { defineConfig } from "vite";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
export default defineConfig({
  plugins: [
    {
      name: "offline-counter",
      apply: "build",
      enforce: "post",
      generateBundle(_, bundle) {
        const urls = [
          "/",
          "/manifest.json",
          "/petal192.png",
          "/petal512.png",
          "/petal-mask.png",
          ...Object.keys(bundle)
            .filter((k) => k.startsWith("assets/"))
            .map((k) => "/" + k),
        ];
        const source = readFileSync("worker.js", "utf8").replace(
          "/*ASSETS*/",
          JSON.stringify(urls),
        );
        this.emitFile({
          type: "asset",
          fileName: "sw.js",
          source: source.replace(
            "VERSION",
            createHash("sha256").update(source).digest("hex").slice(0, 14),
          ),
        });
      },
    },
  ],
});
