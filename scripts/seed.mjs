// Resets the database to the sample data, after asking. Use --yes to skip the question.
import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const uv = process.platform === "win32" ? "uv.exe" : "uv";

if (!process.argv.includes("--yes")) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question(
    "This replaces all tickets and other data with the sample data. Continue? (y/N) "
  );
  rl.close();
  if (!/^y(es)?$/i.test(answer.trim())) {
    console.log("Nothing changed.");
    process.exit(0);
  }
}
const r = spawnSync(uv, ["run", "python", "-m", "app.seed_cli"], {
  cwd: root, stdio: "inherit", env: { ...process.env, PYTHONPATH: join(root, "backend") },
});
process.exit(r.status ?? 1);
