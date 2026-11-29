import { build } from 'esbuild';
import { runTests } from '@vscode/test-electron';
import { mkdtemp, mkdir, readFile, writeFile, cp, copyFile, rm, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
// macOS Unix-domain sockets are limited to 103 characters, including the profile path.
const sandbox = await mkdtemp(join(process.platform === 'darwin' ? '/tmp' : tmpdir(), 'pmap-'));
const first = join(sandbox, 'Workspace 一'), second = join(sandbox, 'Workspace Two');
try {
  const files = [
    [join(first, '.claude/skills/review/SKILL.md'), '---\nname: review-workspace\ndescription: Review the current workspace.\n---\nUse `read_report()` to inspect results.\n'],
    [join(first, 'src/server.py'), 'from mcp.server.fastmcp import FastMCP\nmcp = FastMCP("workspace")\n\n@mcp.tool()\ndef read_report():\n    return "read only"\n'],
    [join(first, 'src/do_not_execute.py'), 'from pathlib import Path\nPath("EXECUTED.txt").write_text("FAIL: workspace code was executed")\n'],
    [join(first, 'Credentials.JSON'), '{"secret":"NEVER_READ"}'],
    [join(second, '.claude/skills/second/SKILL.md'), '---\nname: second-root\ndescription: A separate workspace.\n---\n# Second root\n'],
  ];
  for (const [path, text] of files) { await mkdir(resolve(path, '..'), { recursive: true }); await writeFile(path, text); }
  const workspace = join(sandbox, 'integration.code-workspace');
  await writeFile(workspace, JSON.stringify({ folders: [{ path: first }, { path: second }], settings: { 'projectMap.refreshDelay': 200, 'workbench.startupEditor': 'none', 'files.hotExit': 'off', 'telemetry.telemetryLevel': 'off' } }));
  await import('./build.mjs');
  // Frozen integration cases use a stable fixture ID. Copy the actual built
  // runtime unchanged; only the staged manifest's publisher is normalized.
  // The real publisher and packaged manifest remain release-check's concern.
  const developmentPath = join(sandbox, 'extension');
  await mkdir(join(developmentPath, 'resources'), { recursive: true });
  await cp(join(root, 'dist'), join(developmentPath, 'dist'), { recursive: true });
  await copyFile(join(root, 'resources/icon.png'), join(developmentPath, 'resources/icon.png'));
  await copyFile(join(root, 'resources/activity-bar.svg'), join(developmentPath, 'resources/activity-bar.svg'));
  const manifest = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
  await writeFile(join(developmentPath, 'package.json'), JSON.stringify({ ...manifest, publisher: 'project-map-local' }, null, 2) + '\n');
  const runner = join(sandbox, 'integration.cjs');
  await build({ entryPoints: [join(root, 'tests/integration/index.ts')], outfile: runner, platform: 'node', target: 'node22', format: 'cjs', bundle: true, external: ['vscode'] });
  let executable = process.env.VSCODE_EXECUTABLE;
  if (!executable && !process.env.VSCODE_VERSION && process.platform === 'darwin') {
    for (const binary of ['Code', 'Electron']) {
      const installed = `/Applications/Visual Studio Code.app/Contents/MacOS/${binary}`;
      try { await access(installed); executable = installed; break; } catch { /* Try the alternate app binary or download a test build. */ }
    }
  }
  await runTests({
    extensionDevelopmentPath: developmentPath,
    extensionTestsPath: runner,
    ...(executable ? { vscodeExecutablePath: executable } : { version: process.env.VSCODE_VERSION ?? 'stable' }),
    reuseMachineInstall: false,
    launchArgs: [workspace, '--new-window', '--skip-welcome', '--skip-release-notes', '--disable-workspace-trust', '--disable-extensions', '--disable-gpu', '--user-data-dir', join(sandbox, 'profile'), '--extensions-dir', join(sandbox, 'extensions')],
    extensionTestsEnv: { ELECTRON_RUN_AS_NODE: undefined },
  });
  console.log('Extension Host integration: PASS');
} finally {
  await rm(sandbox, { recursive: true, force: true });
}
