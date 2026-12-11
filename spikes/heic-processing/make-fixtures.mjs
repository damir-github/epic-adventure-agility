// Builds test photos like an iPhone's: 3024 × 4032 portrait, Display P3, EXIF with GPS.
//   node make-fixtures.mjs <dir>     (needs heif-enc with the x265 plugin)
// The upright picture has a red bar at the top and a blue bar at the bottom, so a wrong
// rotation is easy to detect.
//   portrait.jpg      upright pixels, EXIF orientation 1, GPS
//   rotated-exif.jpg  pixels stored sideways + EXIF orientation 6 (how phones save JPEGs)
//   iphone-like.heic  HEVC, pixels stored sideways + `irot` transform, EXIF with GPS and
//                     orientation 6 (iPhone HEIC files carry both; decoders must use `irot` only)
import { execFileSync } from "node:child_process";
import { join } from "node:path";

import sharp from "sharp";

const dir = process.argv[2];
const W = 3024;
const H = 4032;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#7aa564"/><stop offset="1" stop-color="#cfe0d6"/></linearGradient></defs>
  <rect width="${W}" height="${H}" fill="url(#g)"/>
  <rect width="${W}" height="400" fill="#ff0000"/>
  <rect y="${H - 400}" width="${W}" height="400" fill="#0000ff"/>
  <text x="${W / 2}" y="${H / 2}" font-size="600" text-anchor="middle" font-family="sans-serif" fill="#17201c">UP</text>
</svg>`;

const upright = await sharp(Buffer.from(svg)).png().toBuffer();
// Rotated 90° counter-clockwise: a viewer must turn it 90° clockwise (EXIF 6 / irot) to show it upright.
const sideways = await sharp(upright).rotate(-90).png().toBuffer();

// sharp ignores Orientation inside withExif; it is set with withMetadata({ orientation }).
const exif = {
  IFD0: { Make: "Apple", Model: "iPhone 15 Pro" },
  IFD3: {
    GPSLatitudeRef: "N",
    GPSLatitude: "46/1 3/1 0/1",
    GPSLongitudeRef: "E",
    GPSLongitude: "14/1 30/1 0/1",
  },
};

await sharp(upright)
  .withExif(exif)
  .withIccProfile("p3")
  .jpeg({ quality: 90 })
  .toFile(join(dir, "portrait.jpg"));
await sharp(sideways)
  .withExif(exif)
  .withMetadata({ orientation: 6 })
  .withIccProfile("p3")
  .jpeg({ quality: 90 })
  .toFile(join(dir, "rotated-exif.jpg"));

// heif-enc copies EXIF and ICC from the JPEG and turns its EXIF orientation 6 into an `irot`
// box, keeping the pixels sideways: the same layout as an iPhone HEIC.
const source = join(dir, "sideways-source.jpg");
await sharp(sideways)
  .withExif(exif)
  .withMetadata({ orientation: 6 })
  .withIccProfile("p3")
  .jpeg({ quality: 95 })
  .toFile(source);
execFileSync("heif-enc", ["--quality", "80", "-o", join(dir, "iphone-like.heic"), source], {
  stdio: "inherit",
});
console.log(`Fixtures written to ${dir}`);
