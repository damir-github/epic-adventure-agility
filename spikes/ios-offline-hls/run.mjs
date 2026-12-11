// Builds the HLS sample and serves it for the iOS spike app (needs Node and Docker Desktop only):
//   node spikes/ios-offline-hls/run.mjs
// Output: spikes/ios-offline-hls/work/ (git-ignored). Stop the server with Ctrl+C.
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { networkInterfaces } from "node:os";
import { join } from "node:path";

const here = import.meta.dirname;
const work = join(here, "work");
mkdirSync(work, { recursive: true });

const docker = (args) => execFileSync("docker", args, { stdio: "inherit", cwd: here });
docker(["build", "-q", "-t", "eaa-ios-hls", "."]);
docker(["run", "--rm", "-v", `${work}:/work`, "eaa-ios-hls", "make-asset.mjs", "/work"]);

const addresses = Object.values(networkInterfaces())
  .flat()
  .filter((a) => a && a.family === "IPv4" && !a.internal)
  .map((a) => `http://${a.address}:8080`);
console.log(`\nIn the spike app, set the server to one of: ${addresses.join(", ")}`);
console.log(
  "(the iPhone must be on the same network; allow Node/Docker through the Windows firewall)\n",
);
docker([
  "run",
  "--rm",
  "-p",
  "8080:8080",
  "-v",
  `${work}:/work`,
  "eaa-ios-hls",
  "serve.mjs",
  "/work",
]);
