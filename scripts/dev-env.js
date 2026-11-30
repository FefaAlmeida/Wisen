import { spawn } from "node:child_process";
import { readFileSync, unwatchFile, watchFile } from "node:fs";
import { isDeepStrictEqual, parseEnv } from "node:util";

const [envFile, entry] = process.argv.slice(2);
if (!envFile || !entry) throw new Error("Uso: node scripts/dev-env.js <arquivo-env> <entrada>");

// Portas e montagens acompanham o Compose, mesmo quando o .env muda.
const containerKeys = new Set(["NODE_ENV", "PORT", "MODEL_CACHE_DIR"]);
const initial = { ...process.env };
let nextEnvironment = readEnvironment() ?? initial;
let runningEnvironment;
let child;
let reloading = false;
let stopping = false;

function readEnvironment() {
  let contents;
  try {
    contents = readFileSync(envFile, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }

  const values = parseEnv(contents);
  for (const key of Object.keys(values)) {
    if (containerKeys.has(key)) delete values[key];
    else delete initial[key]; // Descarta a cópia inicial que veio do env_file do Compose.
  }
  return { ...initial, ...values };
}

function start() {
  runningEnvironment = nextEnvironment;
  child = spawn(
    process.execPath,
    ["--watch", "--watch-kill-signal=SIGTERM", "--watch-preserve-output", entry],
    { env: runningEnvironment, stdio: "inherit" },
  );
  child.on("error", (error) => console.error(error.message));
  child.once("close", (code) => {
    if (stopping) return;
    if (reloading) {
      reloading = false;
      start();
      return;
    }
    unwatchFile(envFile, reload);
    process.exitCode = code ?? 1;
  });
}

function reload() {
  try {
    nextEnvironment = readEnvironment() ?? nextEnvironment;
  } catch (error) {
    console.error(`Não foi possível reler o arquivo de ambiente (${error.code ?? error.name}).`);
    return;
  }
  if (reloading || isDeepStrictEqual(nextEnvironment, runningEnvironment)) return;
  reloading = true;
  console.log("Arquivo de ambiente atualizado. Reiniciando o processo da aplicação.");
  child.kill("SIGTERM");
}

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => {
    if (stopping) return;
    stopping = true;
    unwatchFile(envFile, reload);
    if (!reloading) child.kill(signal);
  });
}

if (nextEnvironment === initial) {
  console.warn("Arquivo de ambiente fora da montagem. Usando as variáveis iniciais do Compose.");
}
start();
watchFile(envFile, { interval: 500 }, reload);
