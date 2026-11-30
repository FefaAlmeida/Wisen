import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath } from "node:url";

test("recarrega o .env após edição e substituição sem encerrar o supervisor", async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "wisen-dev-env-"));
  const envFile = join(directory, ".env");
  const app = join(directory, "app.mjs");
  const report = join(directory, "report.jsonl");
  await writeFile(envFile, "WISEN_PROBE=before\nPORT=6000\n");
  await writeFile(
    app,
    `import { appendFileSync } from "node:fs";
     appendFileSync(${JSON.stringify(report)}, JSON.stringify([
       process.pid, process.env.WISEN_PROBE ?? null, process.env.PORT, process.env.WISEN_INHERITED
     ]) + "\\n");
     const keepAlive = setInterval(() => {}, 1000);
     process.once("SIGTERM", () => clearInterval(keepAlive));`,
  );

  const runner = fileURLToPath(new URL("../../scripts/dev-env.js", import.meta.url));
  const supervisor = spawn(process.execPath, [runner, envFile, app], {
    env: {
      ...process.env,
      WISEN_PROBE: "compose-snapshot",
      WISEN_INHERITED: "stable",
      PORT: "8080",
    },
    stdio: ["ignore", "ignore", "pipe"],
  });
  let errors = "";
  supervisor.stderr.on("data", (chunk) => {
    errors += chunk;
  });
  const closed = once(supervisor, "close");
  t.after(async () => {
    supervisor.kill("SIGTERM");
    await closed;
    await rm(directory, { recursive: true, force: true });
  });

  async function record(index) {
    for (let attempt = 0; attempt < 100; attempt++) {
      const lines = (await readFile(report, "utf8").catch(() => "")).trim().split("\n");
      if (lines[index]) return JSON.parse(lines[index]);
      if (supervisor.exitCode !== null) break;
      await wait(50);
    }
    assert.fail(`O processo não registrou a alteração: ${errors}`);
  }

  const [first, ...initial] = await record(0);
  assert.deepEqual(initial, ["before", "8080", "stable"]);
  await writeFile(envFile, "WISEN_PROBE=edited\n");
  const [second, ...edited] = await record(1);
  assert.deepEqual(edited, ["edited", "8080", "stable"]);
  assert.notEqual(second, first);

  await writeFile(join(directory, ".env.next"), "WISEN_PROBE=replaced\n");
  await rename(join(directory, ".env.next"), envFile);
  assert.equal((await record(2))[1], "replaced");
  await writeFile(envFile, "# chave removida\n");
  assert.equal((await record(3))[1], null);
  assert.equal(supervisor.exitCode, null);
});
