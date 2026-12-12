// The photo pipeline under test (TS §8.7): any input → WebP `large` (longest side 1600 px) and
// `thumb` (480 px), upright, sRGB, without metadata.
//   node process.mjs <input> <outDir>
// HEIC_DECODER=cli     decode HEIC with libheif's `heif-dec` to PNG first (prebuilt sharp)
// HEIC_DECODER=libvips let sharp/libvips read HEIC itself (sharp built against a libvips with libheif)
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, extname, join } from "node:path";

import sharp from "sharp";

export const SIZES = { large: 1600, thumb: 480 };

function isHeif(buffer) {
  // ISO BMFF: bytes 4..8 are "ftyp", followed by a HEIF brand.
  const brand = buffer.subarray(8, 12).toString("latin1");
  return (
    buffer.subarray(4, 8).toString("latin1") === "ftyp" &&
    /^(heic|heix|hevc|mif1|msf1)$/.test(brand)
  );
}

/** Returns the input as something sharp can read. */
function decodable(path) {
  const buffer = readFileSync(path);
  if (!isHeif(buffer) || process.env.HEIC_DECODER !== "cli") return buffer;
  const dir = mkdtempSync(join(tmpdir(), "heic-"));
  try {
    const png = join(dir, "decoded.png");
    // heif-dec applies the HEIF transforms (irot/imir/clap); the PNG carries no EXIF orientation.
    execFileSync("heif-dec", ["--quiet", path, png], { stdio: ["ignore", "ignore", "pipe"] });
    return readFileSync(png);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export async function processPhoto(path, outDir) {
  const input = decodable(path);
  const name = basename(path, extname(path));
  const results = {};
  for (const [variant, size] of Object.entries(SIZES)) {
    const file = join(outDir, `${name}.${variant}.webp`);
    // rotate(): apply EXIF orientation (JPEG). No keepMetadata/withMetadata: sharp converts to
    // sRGB and writes no EXIF, XMP or ICC, so location data is gone.
    const info = await sharp(input, { failOn: "error" })
      .rotate()
      .resize(size, size, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toFile(file);
    results[variant] = { file, width: info.width, height: info.height, bytes: info.size };
  }
  return results;
}

if (process.argv[1] && import.meta.url.endsWith(basename(process.argv[1]))) {
  const [input, outDir] = process.argv.slice(2);
  const started = performance.now();
  const results = await processPhoto(input, outDir);
  const ms = Math.round(performance.now() - started);
  console.log(
    JSON.stringify({ input, decoder: process.env.HEIC_DECODER ?? "libvips", ms, results }),
  );
}
