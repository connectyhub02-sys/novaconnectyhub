import { build } from "esbuild";
import { copyFileSync, mkdirSync } from "node:fs";
const target = "tmp/voice-pilot/receiver";
mkdirSync(target, { recursive: true });
await build({
  entryPoints: [
    "scripts/voice-pilot/" +
      (process.argv[2] === "inspect" ? "receiver-check" : "receiver") +
      ".ts",
  ],
  platform: "node",
  target: "node22",
  bundle: true,
  format: "cjs",
  alias: {
    "server-only": "./node_modules/next/dist/compiled/server-only/empty.js",
    "@": "./src",
  },
  external: ["playwright-core"],
  outfile: target + "/app.cjs",
});
await build({
  entryPoints: ["scripts/voice-pilot/worker.ts"],
  platform: "browser",
  format: "esm",
  bundle: true,
  outfile: target + "/worker.js",
});
copyFileSync(
  "node_modules/@orkesio-labs/sdk-calls/wasm/app.wasm.gz",
  target + "/engine.gz",
);
copyFileSync("scripts/voice-pilot/receiver.Dockerfile", target + "/Dockerfile");
