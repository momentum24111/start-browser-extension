import { mkdirSync, readFileSync, writeFileSync, unlinkSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Resvg } from "@resvg/resvg-js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const iconsDir = join(__dirname, "../assets/icons");
const SVG_MASTER = join(iconsDir, "favicon.svg");
const SIZES = [16, 32, 48, 64, 128];
const TOOLBAR_SIZES = [16, 32, 48];
const GRAY_FILL = "#8a8a8a";

function renderSvgToPng(svgSource, size) {
  const resvg = new Resvg(svgSource, {
    fitTo: { mode: "width", value: size },
    background: "rgba(0,0,0,0)",
  });
  return resvg.render().asPng();
}

export function generateIcons() {
  if (!existsSync(SVG_MASTER)) {
    throw new Error(`Missing logo master file: ${SVG_MASTER}`);
  }

  mkdirSync(iconsDir, { recursive: true });
  const svg = readFileSync(SVG_MASTER, "utf8");
  const graySvg = svg.replace(/#3ec285/gi, GRAY_FILL);

  for (const size of SIZES) {
    writeFileSync(join(iconsDir, `icon-${size}.png`), renderSvgToPng(svg, size));
  }

  for (const size of TOOLBAR_SIZES) {
    writeFileSync(join(iconsDir, `icon-${size}-gray.png`), renderSvgToPng(graySvg, size));
  }

  for (const obsolete of [".gitkeep", "README.md"]) {
    const path = join(iconsDir, obsolete);
    if (existsSync(path)) {
      unlinkSync(path);
    }
  }

  console.log(
    `Generated icons from favicon.svg: ${SIZES.map((s) => `icon-${s}.png`).join(", ")}; gray: ${TOOLBAR_SIZES.map((s) => `icon-${s}-gray.png`).join(", ")}`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  generateIcons();
}
