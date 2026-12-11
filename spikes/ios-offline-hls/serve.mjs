// Serves /work/hls/* (playlists and encrypted segments) and GET /key (the 16-byte key, like
// `GET /v1/keys/{videoId}` with Cache-Control: no-store), logging every request, so it is visible
// that offline playback makes none.
import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";

const work = process.argv[2] ?? "/work";
const port = Number(process.env.PORT ?? 8080);
const types = { ".m3u8": "application/vnd.apple.mpegurl", ".ts": "video/mp2t" };

createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const log = (status) =>
    console.log(`${new Date().toISOString()} ${req.method} ${path} ${status}`);
  if (path === "/key") {
    res.writeHead(200, { "Content-Type": "application/octet-stream", "Cache-Control": "no-store" });
    res.end(readFileSync(join(work, "key.bin")));
    return log(200);
  }
  const file = normalize(join(work, path));
  if (
    !path.startsWith("/hls/") ||
    !file.startsWith(join(work, "hls")) ||
    !existsSync(file) ||
    !statSync(file).isFile()
  ) {
    res.writeHead(404).end();
    return log(404);
  }
  res.writeHead(200, { "Content-Type": types[extname(file)] ?? "application/octet-stream" });
  createReadStream(file).pipe(res);
  log(200);
}).listen(port, () => console.log(`Serving on port ${port}: /hls/master.m3u8 and /key`));
