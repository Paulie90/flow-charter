// Validates one built package: packed file list and install test in clean projects.
// Usage: node scripts/check-package.mjs <package dir>, after `npm run build`
// (see docs/adr/0006-package-validation.md and docs/adr/0012-monorepo.md).
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const repoRoot = path.resolve(import.meta.dirname, "..");
const root = path.resolve(process.argv[2] ?? ".");
const tsc = path.join(repoRoot, "node_modules", "typescript", "bin", "tsc");
const shell = process.platform === "win32"; // npm is a .cmd file on Windows
const pkgName = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).name;

// Without a DOM, `createChart` must still reject invalid input: it validates before it touches the document.
const CREATE_INVALID_CHART = `try {
           createChart({
             container: null,
             nodeTypes: [],
             diagram: { version: 1, nodes: [{ id: 'a', type: 'task', x: 0, y: 0 }], links: [] },
           });
           process.exit(1);
         } catch (error) {
           if (!(error instanceof DiagramValidationError)) throw error;
         }`;

// Per package: dependencies to pack and install next to it, plus the consumer smoke snippets.
const CHECKS = {
  "flow-charter": {
    dependencies: [],
    esm: `const { createChart, DiagramValidationError } = await import('${pkgName}');
         ${CREATE_INVALID_CHART}
         if (!import.meta.resolve('${pkgName}/style.css').endsWith('dist/style.css')) process.exit(1);`,
    cjs: `const { createChart, DiagramValidationError } = require('${pkgName}');
         ${CREATE_INVALID_CHART}
         if (!require.resolve('${pkgName}/style.css').endsWith('style.css')) process.exit(1);`,
    ts: `import { type Chart, createChart, type NodeType } from '${pkgName}';

const nodeTypes: NodeType[] = [{ id: 'task', label: 'Task', shape: 'rect', width: 120, height: 60 }];

export async function start(container: HTMLElement): Promise<Chart> {
  const chart = createChart({ container, nodeTypes });

  chart.on('node:drop', ({ node, previous }) => console.log(node.x - previous.x));
  await chart.createNode({ type: 'task', x: 0, y: 0 });

  return chart;
}
`,
  },
  "flow-charter-react": {
    // flow-charter is not on the registry yet, so its tarball is installed together with this one
    dependencies: [path.join(repoRoot, "packages", "flow-charter")],
    esm: `const { CORE_MODULE } = await import('${pkgName}');
         if (typeof CORE_MODULE !== 'object') process.exit(1);`,
    cjs: `const { CORE_MODULE } = require('${pkgName}');
         if (typeof CORE_MODULE !== 'object') process.exit(1);`,
    ts: `import { CORE_MODULE } from '${pkgName}';

export const loaded: object = CORE_MODULE;
`,
  },
};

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

function pack(dir, destination) {
  // `--ignore-scripts` skips `prepare` (git hook setup), not needed for the tarball.
  const out = run("npm", ["pack", "--json", "--ignore-scripts", "--pack-destination", destination], dir);
  const [packed] = Object.values(JSON.parse(out));
  return packed;
}

function writeProject(dir, files) {
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, content] of Object.entries(files)) {
    fs.writeFileSync(path.join(dir, name), content);
  }
}

async function main() {
  const check = CHECKS[pkgName];
  if (!check) throw new Error(`No checks defined for package ${pkgName}`);

  if (!fs.existsSync(path.join(root, "dist"))) {
    throw new Error("dist/ does not exist: run `npm run build` first.");
  }
  ok("dist/ exists");

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "flow-charter-check-"));
  try {
    const packed = pack(root, tmp);
    const dependencyTarballs = check.dependencies.map((dir) => path.join(tmp, pack(dir, tmp).filename));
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
      run("npm", ["install", tarball, ...dependencyTarballs, "--no-audit", "--no-fund", "--no-package-lock"], dir);
    };

    const esmDir = path.join(tmp, "esm");
    install(esmDir, "module");
    run(process.execPath, ["--input-type=module", "-e", check.esm], esmDir);
    ok("ESM: the package imports in plain Node");

    const cjsDir = path.join(tmp, "cjs");
    install(cjsDir, "commonjs");
    run(process.execPath, ["-e", check.cjs], cjsDir);
    ok("CJS: the package requires in plain Node");

    const tsDir = path.join(tmp, "ts");
    install(tsDir, "module");
    const source = check.ts;
    writeProject(tsDir, { "esm.mts": source, "cjs.cts": source });
    run(
      process.execPath,
      [tsc, "--module", "nodenext", "--moduleResolution", "nodenext", "--strict", "--noEmit", "esm.mts", "cjs.cts"],
      tsDir,
    );
    ok("TypeScript: a consumer compiles under nodenext for ESM and CJS");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(`FAIL ${error.message}`);
  process.exit(1);
});
