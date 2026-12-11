// Writes an AES-128 HLS sample to /work/hls like the M3 worker will (TS §8.2): H.264 + AAC,
// 720p, 2 s segments, one random 16-byte key, IV per segment (the segment number), and a key
// URI with the custom scheme the app's resource loader handles (TS §8.5).
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";

const work = process.argv[2] ?? "/work";
const seconds = Number(process.env.DURATION ?? 30);
rmSync(`${work}/hls`, { recursive: true, force: true });
mkdirSync(`${work}/hls/720p`, { recursive: true });

const key = randomBytes(16);
writeFileSync(`${work}/key.bin`, key);
writeFileSync(`${work}/keyinfo`, `eaakey://spike/video-1\n${work}/key.bin\n`);

execFileSync(
  "ffmpeg",
  [
    ...["-hide_banner", "-loglevel", "error", "-y"],
    ...["-f", "lavfi", "-i", `testsrc2=size=1280x720:rate=30:duration=${seconds}`],
    ...["-f", "lavfi", "-i", `sine=frequency=440:duration=${seconds}`],
    ...["-c:v", "libx264", "-profile:v", "high", "-b:v", "2500k", "-pix_fmt", "yuv420p"],
    ...["-g", "60", "-keyint_min", "60", "-sc_threshold", "0"],
    ...["-c:a", "aac", "-b:a", "128k"],
    ...["-f", "hls", "-hls_time", "2", "-hls_playlist_type", "vod"],
    ...["-hls_key_info_file", `${work}/keyinfo`],
    ...["-hls_segment_filename", `${work}/hls/720p/seg_%05d.ts`],
    `${work}/hls/720p/index.m3u8`,
  ],
  { stdio: "inherit" },
);

writeFileSync(
  `${work}/hls/master.m3u8`,
  [
    "#EXTM3U",
    "#EXT-X-VERSION:3",
    '#EXT-X-STREAM-INF:BANDWIDTH=2800000,RESOLUTION=1280x720,CODECS="avc1.640028,mp4a.40.2"',
    "720p/index.m3u8",
    "",
  ].join("\n"),
);
console.log(`HLS sample (${seconds} s) and key written to ${work}; key ${key.toString("hex")}`);
