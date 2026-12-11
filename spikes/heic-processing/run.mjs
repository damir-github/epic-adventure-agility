// Runs the whole spike in Docker and prints the results (needs Node and Docker Desktop only):
//   node spikes/heic-processing/run.mjs                   synthetic fixtures
//   node spikes/heic-processing/run.mjs C:\path\IMG.HEIC  also your own photos (never committed)
// Output: spikes/heic-processing/work/ (git-ignored).
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, rmSync } from "node:fs";
import { basename, join } from "node:path";

const here = import.meta.dirname;
const work = join(here, "work");
const options = { cli: "Dockerfile.cli", libvips: "Dockerfile.libvips" };

const docker = (args) => execFileSync("docker", args, { stdio: "inherit", cwd: here });
const run = (image, args) => docker(["run", "--rm", "-v", `${work}:/work`, ...image, ...args]);

rmSync(work, { recursive: true, force: true });
mkdirSync(join(work, "fixtures"), { recursive: true });

docker([
  "build",
  "-q",
  "-f",
  "Dockerfile.cli",
  "--target",
  "fixtures",
  "-t",
  "eaa-heic-fixtures",
  ".",
]);
run(["eaa-heic-fixtures"], ["/work/fixtures"]);
const inputs = ["iphone-like.heic", "portrait.jpg", "rotated-exif.jpg"];
for (const photo of process.argv.slice(2)) {
  copyFileSync(photo, join(work, "fixtures", basename(photo)));
  inputs.push(basename(photo));
}

let failed = false;
for (const [name, dockerfile] of Object.entries(options)) {
  const image = `eaa-heic-${name}`;
  const target = name === "cli" ? ["--target", "worker"] : [];
  docker(["build", "-q", "-f", dockerfile, ...target, "-t", image, "."]);
  mkdirSync(join(work, `out-${name}`), { recursive: true });
  console.log(`\n== Option ${name}`);
  for (const input of inputs) run([image], [`/work/fixtures/${input}`, `/work/out-${name}`]);
  try {
    run(["--entrypoint", "node", image], ["verify.mjs", `/work/out-${name}`]);
  } catch {
    failed = true;
  }
}
process.exitCode = failed ? 1 : 0;
