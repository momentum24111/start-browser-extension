import { mkdirSync, writeFileSync, rmSync, cpSync, existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const watch = process.argv.includes("--watch");
const explicitTargets = process.argv
  .slice(2)
  .filter((arg) => !arg.startsWith("-") && ["chrome", "edge", "firefox"].includes(arg));
const targets = explicitTargets.length > 0 ? explicitTargets : ["chrome", "edge", "firefox"];

async function ensureIcons() {
  const mod = await import("./generate-icons.mjs");
  mod.generateIcons();
}

function writeManifest(target, outDir) {
  const source =
    target === "firefox"
      ? join(root, "manifests/firefox.json")
      : join(root, "manifests/chromium.json");
  writeFileSync(join(outDir, "manifest.json"), readFileSync(source));
}

function copyStatic(outDir) {
  mkdirSync(join(outDir, "popup"), { recursive: true });
  mkdirSync(join(outDir, "options"), { recursive: true });
  cpSync(join(root, "src/popup/index.html"), join(outDir, "popup/index.html"));
  cpSync(join(root, "src/popup/popup.css"), join(outDir, "popup/popup.css"));
  cpSync(join(root, "src/options/index.html"), join(outDir, "options/index.html"));
  cpSync(join(root, "src/options/options.css"), join(outDir, "options/options.css"));
  cpSync(join(root, "assets/icons"), join(outDir, "assets/icons"), {
    recursive: true,
    filter: (src) => !/(^|[\\/])(Thumbs\.db|\.DS_Store|desktop\.ini)$/i.test(src),
  });
  cpSync(join(root, "_locales"), join(outDir, "_locales"), { recursive: true });
}

async function bundleTarget(outDir) {
  await esbuild.build({
    entryPoints: {
      background: join(root, "src/background/index.ts"),
      "popup/popup": join(root, "src/popup/popup.ts"),
      "options/options": join(root, "src/options/options.ts"),
    },
    outdir: outDir,
    bundle: true,
    format: "iife",
    platform: "browser",
    target: ["es2020"],
    sourcemap: false,
    logLevel: "silent",
  });
}

async function buildTarget(target) {
  const outDir = join(root, "dist", target);
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  await bundleTarget(outDir);
  copyStatic(outDir);
  writeManifest(target, outDir);

  for (const required of [
    "background.js",
    "popup/popup.js",
    "popup/index.html",
    "options/options.js",
    "options/index.html",
    "manifest.json",
  ]) {
    if (!existsSync(join(outDir, required))) {
      throw new Error(`Missing ${required} in dist/${target}`);
    }
  }

  console.log(`Built dist/${target}`);
}

async function buildAll() {
  await ensureIcons();
  for (const target of targets) {
    await buildTarget(target);
  }
}

if (watch) {
  await ensureIcons();
  console.log("Watching source files…");
  const ctx = await esbuild.context({
    entryPoints: {
      background: join(root, "src/background/index.ts"),
      "popup/popup": join(root, "src/popup/popup.ts"),
      "options/options": join(root, "src/options/options.ts"),
    },
    outdir: join(root, "dist", ".watch-tmp"),
    bundle: true,
    format: "iife",
    platform: "browser",
    target: ["es2020"],
    logLevel: "info",
    plugins: [
      {
        name: "rebuild-targets",
        setup(build) {
          build.onEnd(async (result) => {
            if (result.errors.length) return;
            for (const target of ["chrome", "edge", "firefox"]) {
              await buildTarget(target);
            }
          });
        },
      },
    ],
  });
  await ctx.watch();
} else {
  await buildAll();
}
