// Checks the WebP files written by process.mjs: size, orientation, no metadata.
//   node verify.mjs <outDir>
import { readdirSync } from "node:fs";
import { join } from "node:path";

import sharp from "sharp";

const dir = process.argv[2];
let failures = 0;

async function edgeColour(file, top) {
  const meta = await sharp(file).metadata();
  const band = Math.max(1, Math.round(meta.height * 0.04));
  const { data } = await sharp(file)
    .extract({ left: 0, top: top ? 0 : meta.height - band, width: meta.width, height: band })
    .resize(1, 1)
    .raw()
    .toBuffer({ resolveWithObject: true });
  const [r, , b] = data;
  return r > 180 && b < 90 ? "red" : b > 180 && r < 90 ? "blue" : `rgb(${[...data].join(",")})`;
}

for (const name of readdirSync(dir)
  .filter((f) => f.endsWith(".webp"))
  .sort()) {
  const file = join(dir, name);
  const meta = await sharp(file).metadata();
  const expected = name.includes(".large.") ? 1600 : 480;
  const checks = {
    webp: meta.format === "webp",
    longestSide: Math.max(meta.width, meta.height) === expected,
    portrait: meta.height > meta.width,
    redOnTop: (await edgeColour(file, true)) === "red",
    blueAtBottom: (await edgeColour(file, false)) === "blue",
    noExif: !meta.exif,
    noXmp: !meta.xmp,
    noIcc: !meta.icc,
    noOrientationTag: meta.orientation === undefined,
  };
  const failed = Object.entries(checks)
    .filter(([, ok]) => !ok)
    .map(([check]) => check);
  failures += failed.length;
  console.log(
    `${failed.length ? "FAIL" : "ok  "} ${name} ${meta.width}x${meta.height} ${failed.join(" ")}`,
  );
}
if (failures) process.exit(1);
