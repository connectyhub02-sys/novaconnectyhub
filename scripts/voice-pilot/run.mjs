import { build } from "esbuild";
import { mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
const target = "tmp/voice-pilot/run.cjs";
mkdirSync("tmp/voice-pilot", { recursive: true });
await build({
  entryPoints: ["scripts/voice-pilot/main.ts"],
  platform: "node",
  bundle: true,
  format: "cjs",
  packages: "external",
  alias: {
    "server-only": "./node_modules/next/dist/compiled/server-only/empty.js",
    "@": "./src",
  },
  outfile: target,
});
await import(pathToFileURL(target).href);
