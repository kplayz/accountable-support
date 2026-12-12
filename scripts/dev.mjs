// Starts the backend and frontend together. Fetches what is missing on the first run.
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const uv = process.platform === "win32" ? "uv.exe" : "uv";
const frontendPort = process.env.FRONTEND_PORT || "5180";
const backendPort = process.env.BACKEND_PORT || "8780";

function run(cmd, args) {
  const r = spawnSync(cmd, args, { cwd: root, stdio: "inherit", shell: process.platform === "win32" });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

if (!existsSync(join(root, "node_modules"))) {
  console.log("First run: installing frontend packages...");
  run(npm, ["install"]);
}
console.log("Checking backend packages...");
run(uv, ["sync", "--quiet"]);

const env = { ...process.env, BACKEND_PORT: backendPort, FRONTEND_PORT: frontendPort };
const children = [
  spawn(uv, ["run", "uvicorn", "app.main:app_factory", "--factory", "--app-dir", "backend",
    "--port", backendPort, "--host", "127.0.0.1"], { cwd: root, stdio: "inherit", env }),
  spawn(npm, ["run", "dev", "-w", "frontend"], { cwd: root, stdio: "inherit", env,
    shell: process.platform === "win32" }),
];

console.log(`\nAccountable Support is starting. Open http://localhost:${frontendPort}\n`);

let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const c of children) c.kill();
  process.exit(code);
}
for (const c of children) c.on("exit", (code) => stop(code ?? 0));
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
