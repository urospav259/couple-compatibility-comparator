import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const databaseUrl = process.env.TEST_DATABASE_URL ?? "postgresql+psycopg://dating:dating-test-only@127.0.0.1:55433/dating_poc_test";
const parsed = new URL(databaseUrl);
if (parsed.protocol !== "postgresql+psycopg:" || parsed.pathname !== "/dating_poc_test") throw new Error("Browser tests require the isolated dating_poc_test database.");
const schema = `web_${randomUUID().replaceAll("-", "")}`;
const scoped = new URL(databaseUrl);
scoped.searchParams.set("options", `-csearch_path=${schema}`);
const baseEnv = { ...process.env, DATING_DATABASE_URL: databaseUrl, DATING_ENVIRONMENT: "test" };
const env = { ...baseEnv, DATING_DATABASE_URL: scoped.toString() };
const uv = (...args) => ["--directory", "api", "run", "--locked", ...args];
function run(command, args, childEnv) {
  const result = spawnSync(command, args, { cwd: root, env: childEnv, stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} failed (${result.status ?? result.signal}).`);
}
try {
  run("uv", uv("python", "tests/support/browser_database.py", "create", "--schema", schema), baseEnv);
  run("uv", uv("alembic", "upgrade", "head"), env);
  run("uv", uv("python", "-m", "compatibility_lab.seed", "--demo"), env);
  run("pnpm", ["--filter", "@dating-poc/web", "test:e2e", ...process.argv.slice(2)], env);
} catch (error) {
  console.error(error instanceof Error ? error.message : "Browser verification failed.");
  process.exitCode = 1;
} finally {
  run("uv", uv("python", "tests/support/browser_database.py", "drop", "--schema", schema), baseEnv);
}
