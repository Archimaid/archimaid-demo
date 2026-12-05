import { spawnSync } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { serializeArchiMate, validateArchiMate } from "archimaid/language";
import { loadArchiMateRepository } from "archimaid/repository";

const args = process.argv.slice(2);
if (args.length > 1 || (args.length === 1 && args[0] !== "--render")) {
  throw new Error("Usage: node scripts/build.mjs [--render]");
}

const root = fileURLToPath(new URL("../", import.meta.url));
const loaded = await loadArchiMateRepository(root);
for (const diagnostic of loaded.diagnostics) {
  console.error(
    `${diagnostic.file}:${diagnostic.line}:${diagnostic.column}: ${diagnostic.message}`,
  );
}
if (!loaded.repository)
  throw new Error("Repository validation failed; no views were built.");

const output = join(root, "output");
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
// Invoke the installed package's declared CLI entry with the current Node runtime.
const cli = fileURLToPath(
  new URL("./cli.js", import.meta.resolve("archimaid")),
);
for (const [viewPath, view] of loaded.repository.views) {
  const source = serializeArchiMate(view.model);
  const compiled = validateArchiMate(source);
  if (compiled.diagnostics.some(({ severity }) => severity === "error")) {
    throw new Error(`Compiled view failed standalone validation: ${viewPath}`);
  }
  const name = basename(viewPath, ".mmd");
  const target = join(output, `${name}.mmd`);
  await writeFile(target, source);
  console.log(`Compiled ${viewPath} -> output/${name}.mmd`);
  if (args[0] === "--render") {
    const result = spawnSync(
      process.execPath,
      [cli, "render", target, join(output, `${name}.svg`)],
      {
        cwd: root,
        stdio: "inherit",
      },
    );
    if (result.error) throw result.error;
    if (result.status !== 0)
      throw new Error(`Rendering ${viewPath} failed (exit ${result.status}).`);
  }
}
