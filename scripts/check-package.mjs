// Validates the built package: packed file list and install test in clean projects.
// Run after `npm run build` (see docs/adr/0006-package-validation.md).
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const tsc = path.join(root, "node_modules", "typescript", "bin", "tsc");
const shell = process.platform === "win32"; // npm is a .cmd file on Windows
const pkgName = "flow-charter";

const ok = (message) => console.log(`ok ${message}`);

function run(command, args, cwd) {
  try {
    return execFileSync(command, args, { cwd, encoding: "utf8", shell, stdio: "pipe" });
  } catch (error) {
    throw new Error(`\`${command} ${args.join(" ")}\` failed:\n${error.stdout ?? ""}${error.stderr ?? ""}`);
  }
}

// Every file target in the `exports` map (strings at any depth), without `./package.json`.
function exportTargets(value) {
  if (typeof value === "string") return [value];
  return Object.values(value).flatMap(exportTargets);
}

function writeProject(dir, files) {
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, content] of Object.entries(files)) {
    fs.writeFileSync(path.join(dir, name), content);
  }
}

async function main() {
  if (!fs.existsSync(path.join(root, "dist"))) {
    throw new Error("dist/ does not exist: run `npm run build` first.");
  }
  ok("dist/ exists");

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "flow-charter-check-"));
  try {
    // `--ignore-scripts` skips `prepare` (git hook setup), not needed for the tarball.
    const out = run("npm", ["pack", "--json", "--ignore-scripts", "--pack-destination", tmp], root);
    // npm 12 prints an object keyed by package name, npm 11 (bundled with Node 26) an array.
    const [packed] = Object.values(JSON.parse(out));
    const tarball = path.join(tmp, packed.filename);
    const files = packed.files.map((file) => file.path);
    const { exports } = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));

    const unexpected = files.filter(
      (file) => !["package.json", "README.md", "LICENSE"].includes(file) && !file.startsWith("dist/"),
    );
    if (unexpected.length > 0) throw new Error(`Unexpected files in the package: ${unexpected}`);
    ok(`packed ${files.length} files, only dist/, package.json, README.md and LICENSE`);

    const missing = exportTargets(exports)
      .filter((target) => target !== "./package.json")
      .filter((target) => !files.includes(target.replace(/^\.\//, "")));
    if (missing.length > 0) throw new Error(`exports point to files missing in the package: ${missing}`);
    ok("every `exports` target is in the package");

    const install = (dir, type) => {
      writeProject(dir, { "package.json": JSON.stringify({ name: "consumer", type }) });
      run("npm", ["install", tarball, "--no-audit", "--no-fund", "--no-package-lock"], dir);
    };

    const esmDir = path.join(tmp, "esm");
    install(esmDir, "module");
    run(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `const { createChart } = await import('${pkgName}');
         if (typeof createChart !== 'function') process.exit(1);
         if (!import.meta.resolve('${pkgName}/style.css').endsWith('dist/style.css')) process.exit(1);`,
      ],
      esmDir,
    );
    ok("ESM: createChart imports and style.css resolves in plain Node");

    const cjsDir = path.join(tmp, "cjs");
    install(cjsDir, "commonjs");
    run(
      process.execPath,
      [
        "-e",
        `const { createChart } = require('${pkgName}');
         if (typeof createChart !== 'function') process.exit(1);
         if (!require.resolve('${pkgName}/style.css').endsWith('style.css')) process.exit(1);`,
      ],
      cjsDir,
    );
    ok("CJS: createChart requires and style.css resolves in plain Node");

    const tsDir = path.join(tmp, "ts");
    install(tsDir, "module");
    // a typed node type and listener prove the public types work for consumers
    const source = `import { createChart, type NodeType } from '${pkgName}';

const task: NodeType<{ done: boolean }> = {
  render: (node) => {
    const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    group.setAttribute('class', node.data?.done ? 'done' : 'todo');
    return group;
  },
};

export function mount(container: HTMLElement): () => void {
  const chart = createChart(container, { nodeTypes: { task } });
  return chart.on('node:move', ({ node, x, y }) => console.log(node.id, x + y));
}
`;
    writeProject(tsDir, { "esm.mts": source, "cjs.cts": source });
    run(
      process.execPath,
      [tsc, "--module", "nodenext", "--moduleResolution", "nodenext", "--strict", "--noEmit", "esm.mts", "cjs.cts"],
      tsDir,
    );
    ok("TypeScript: createChart with a typed node type and listener compiles under nodenext for ESM and CJS");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(`FAIL ${error.message}`);
  process.exit(1);
});
