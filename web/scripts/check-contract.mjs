import { readFile, rm } from "node:fs/promises";
import { execFileSync } from "node:child_process";
const output = "src/api/generated/schema.check.ts";
try {
  execFileSync(
    "pnpm",
    [
      "exec",
      "openapi-typescript",
      "../api/contracts/openapi.json",
      "-o",
      output,
    ],
    { stdio: "pipe" },
  );
  const generated = await readFile(output, "utf8");
  const committed = await readFile("src/api/generated/schema.ts", "utf8");
  if (generated !== committed)
    throw new Error("Generated types are stale. Run pnpm contracts:generate.");
} finally {
  await rm(output, { force: true });
}
