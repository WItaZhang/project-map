# Project Map

**A visual workspace for understanding agent projects.**

[Live demo](https://project-map-omega.vercel.app/) · [VS Code extension](extensions/vscode/README.md) · [Quality report](docs/quality-report.md) · [简体中文](README.zh-CN.md) · [Walkthrough guide](docs/demo.md) · [Contributing](CONTRIBUTING.md) · [MIT license](LICENSE)

Skills, agents, plugins, commands, MCP configuration, and implementation files often live in different parts of a repository. Project Map brings them onto one interactive canvas so you can follow a capability to its source and inspect the evidence behind each connection.

Connect a public GitHub repository, or import a project folder or ZIP. **Basic analysis runs in your browser with no model or API key.** Names and descriptions come from source metadata, docstrings, and static strings. Optional **Enhanced** analysis uses your own OpenRouter key to suggest business modules.

**Status:** read-only source explorer with **English and 简体中文** interfaces. Switch languages in the top bar without losing your place. The bundled Career Agent example is synthetic; the welcome screen also opens real public repositories.

The [VS Code extension](extensions/vscode/README.md) brings the map into your editor, opens source evidence at the corresponding line, and refreshes after saved workspace changes. Click the **Project Map** icon in the Activity Bar and select your project folder to open its map. Install `witazhang.project-map` from [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=witazhang.project-map) or run `code --install-extension witazhang.project-map`. You can also build the independent package in `extensions/vscode` and install its VSIX.

## Watch the walkthrough

Import a project or connect GitHub, then follow Skills and tools to their source code.

https://github.com/user-attachments/assets/34698cbd-12a3-4acb-b199-e94fe6db4f25

[English MP4](https://github.com/WItaZhang/project-map/releases/download/v0.3.0/project-map-walkthrough-en.mp4) · [中文视频](README.zh-CN.md#观看完整演示) · [中文 MP4](https://github.com/WItaZhang/project-map/releases/download/v0.3.0/project-map-walkthrough-zh.mp4) · [Editable video project](video/README.md)

<details>
<summary>Short animated preview</summary>

![English preview of the Project Map walkthrough](docs/assets/project-map-demo-en.gif)

</details>

## Try it

[Open Project Map](https://witazhang.github.io/project-map/) and choose **Open demo** or click an object in the sample map. Connect a public repository with **GitHub repository**, or choose a local ZIP or folder.

The **中文 / EN** control switches the whole interface instantly. Your browser language sets the initial choice; your preference is saved on this device. Project names, descriptions and code stay in their original language.

### Connect GitHub

1. Choose **GitHub repository / GitHub 仓库** on the welcome screen, or **Add project → Connect GitHub**.
2. Paste `https://github.com/owner/repo` or `owner/repo`, then choose **Find repository / 读取仓库**.
3. Select a branch and choose **Connect repository / 连接仓库**. The app reads the cloud file tree and supported source files directly from GitHub. You do not need to download a ZIP or clone the repository.
4. Explore the map. The sidebar records the branch and commit. **View on GitHub / 在 GitHub 查看** opens the relevant source line at that same commit.
5. After pushing changes to GitHub, choose **Refresh from GitHub / 从 GitHub 刷新** to read the branch again.

GitHub remains the source of the project; analysis runs in your browser. Each load is a consistent commit snapshot. This connection currently supports public repositories without sign-in; it does not watch for changes, write commits, or create a cloud workspace.

### Navigate the map

Scripts are organized by their parent directory in collapsible groups. Expand a
folder to inspect its files, and select a script to see its specific relationships.
Use the **Back / Forward** arrows above the canvas to revisit objects and views
with their zoom, position and inspector context. History stays in the current map
session; a new selection after going back starts a new branch.

### Explore business modules with Enhanced

Open a project, choose **Enhanced / 加强版** in the toolbar, and enter your own OpenRouter API key. The dialog links to [API keys](https://openrouter.ai/settings/keys), [credits](https://openrouter.ai/settings/credits), and [model pricing](https://openrouter.ai/models). Review the exact metadata preview, consent to that request, and choose **Generate business modules**.

Suggestions group existing objects by business responsibility. Each group is labeled **AI inference**, and its members link back to the original map. AI does not add call relationships or change the source-derived graph. Updating the project clears suggestions.

The metadata preview uses short request-local object IDs. Returned memberships
are validated and mapped back to the original objects locally, reducing output
spent repeating long file paths. Truncation, refusal, invalid output and service
errors have separate messages; failed requests are never retried automatically.

The key stays in the current window's memory and can be cleared at any time. Only bounded names, relative paths, descriptions, types and static relationships are sent directly to OpenRouter and the chosen provider; full source files and configuration values are excluded. Up to 300 objects, 600 relationships and 60 KiB of metadata are included, with truncation shown before sending. Metadata can still contain private project information: inspect the preview. Requests are billed to your OpenRouter account, with no automatic retries; cancellation cannot undo work already billed. Basic mode remains usable without this feature.

### Share and export

Choose **Share map** in the sidebar to copy a link to the public repository's exact commit and selected object. Opening it rebuilds the same snapshot. Back and forward navigate object selections; **Refresh from GitHub** explicitly advances to the current branch commit. A repository entry link can also use `#github/owner/repo`.

**Export JSON** saves a versioned graph (`schemaVersion: 1`) with objects, relationships, evidence and repository provenance. It omits full source files, but evidence snippets and relative source paths remain in the export. This format is for downstream tools; it is not an offline workspace backup. Local imports do not create public share links.

### Run locally

Development requires **Node.js 22 LTS (22.18+) or 24.11+** and npm. From this repository's directory:

```sh
git clone https://github.com/WItaZhang/project-map.git
cd project-map
npm ci
npm run dev
```

Open **http://127.0.0.1:4173** and choose **Open demo / 打开示例**. No project, account, model key, or Python installation is needed to try the example.

For a local project, use **Add project / 导入项目** → **Choose ZIP / 选择 ZIP 文件** or **Choose folder / 选择项目文件夹**. You can also drop a ZIP onto the app. Use a modern browser with module Web Worker support; ZIP import is available when directory selection is unavailable.

## From a capability to its implementation

A complete example using the included Career Agent:

1. **Start with a Skill.** Select `discover-jobs` in the browser or canvas. The map focuses on its immediate neighbors.
2. **Check the connection.** Open **Relations / 关系**, find `search_jobs`, and select **Evidence / 出处**. The inspector shows the reference in `SKILL.md`, its path and line, and whether it is a declaration or a text mention.
3. **Find the implementation.** Select the `search_jobs` node, then **Source / 源码**. Its definition in `src/server.py` is highlighted. Copy the relative `path:line` to locate it in your editor.
4. **Explore the surrounding project.** Search names, descriptions, or paths; filter by object type; switch between **Overview / 全览** and **Focus / 聚焦**. Pan, zoom, drag nodes, or fit the canvas to the view.
5. **Make changes in your editor, then refresh.** Reimport local files, or push your changes and choose **Refresh from GitHub** for a connected repository. The map shows a snapshot; it does not edit source files or watch for changes.

## What it recognizes

Support is based on explicit syntax and a small set of adapters. Finding a file from a framework does not imply full support for that framework.

| Input | Extracted objects and relationships | Current scope |
| --- | --- | --- |
| `SKILL.md` | Skill names, descriptions, declared tools, and document/tool/script references | YAML frontmatter, explicit script paths and unique script filenames within the Skill directory; source lines retained as evidence |
| Agent Markdown | Agent definitions and declared or mentioned tools | Markdown under `agents/`, including Claude/Codex/Copilot and plugin agents; selected matching Codex TOML adapters |
| Python | Scripts, docstrings, project-local imports, decorated tools, and recognized MCP server instances | Nested `@receiver.tool(...)`, imported OpenAI `@function_tool`, LangChain / Claude SDK `@tool` aliases and name overrides; a `Toolbox` adapter |
| JavaScript / TypeScript | Scripts, relative imports, tool registrations, and recognized MCP SDK server instances | Nested MCP registrations, static local constants, Claude SDK inline tools, named OpenAI / LangChain tool factories, and exported `tool(...)` objects; scope-aware server binding |
| Shell scripts | File-level script nodes and document references | `.sh`, `.bash`, `.zsh`, `.ps1`; extensionless files in `scripts/` or `bin/` with recognized interpreter shebangs; no shell execution or call-graph parsing |
| Plugins and instructions | Plugin components, commands, hooks, instruction documents and local file references | `.claude-plugin/plugin.json`, local marketplace entries, `commands/`, `hooks.json`, `AGENTS.md`, `CLAUDE.md` |
| MCP host configuration | Configuration nodes and declared server entries | `.mcp.json`, `mcp.json`, `.codex/config.toml`, and `.claude/settings.json`, using `mcpServers` or `mcp_servers` |
| Project configuration | Source entry points for configuration | Root `package.json`, `pyproject.toml`, and direct JSON/YAML/TOML files under `config/`, `configs/`, or `settings/` |

**Script / 脚本** represents an individual source file. A business module can span several scripts and needs architectural context beyond these file nodes.

Skill instructions using `python -m package` can link to an existing `package.py` or `package/__main__.py`, including a unique `src/` equivalent. Supported Python version names and `uv run` / `poetry run` wrappers are recognized. These are local textual entry-point references; they do not infer which functions handle subcommands and do not need Enhanced mode or an API key.

The basic scanner preserves missing descriptions as empty values. Business grouping is available separately through the opt-in Enhanced view. Exported script nodes retain the legacy `kind: "module"` identifier for compatibility; this represents a file, not a business module.

### Read the edges as evidence

Every relationship includes a source path, line number, and evidence text where available.

| Evidence | Meaning |
| --- | --- |
| Static source | A recognized import, registration, or implementation location exists in the source. |
| Explicit declaration | A document or configuration explicitly lists a tool or server. |
| Directory convention | A component lives under a plugin's recognized component directory. This is structural membership, not execution. |
| Text reference | Instructions mention another recognized object. This does not establish execution. |
| Registry adapter candidate | A supported registration pattern connects candidate tools to a server; runtime configuration may expose a smaller set. |

A configured MCP endpoint and a server instance found in code keep separate identities, even when their names match. The app never starts or connects to either. Ambiguous names and unsupported dynamic registrations may remain unlinked.

## Privacy and execution boundaries

- **Local imports.** ZIP decompression and basic analysis run in a browser Web Worker. Folder files are read through the browser's file picker. Basic analysis does not send local project contents over the network or call a model or MCP service.
- **Optional Enhanced analysis.** A model request happens only after explicit consent to the metadata preview. The browser connects directly to OpenRouter; there is no Project Map analysis server. Provider routing excludes providers marked as collecting data for training, but does not guarantee zero retention. See [OpenRouter's data policies](https://openrouter.ai/docs/guides/privacy/provider-logging). Keys and AI suggestions are not saved to browser storage or JSON exports.
- **GitHub connection.** When you connect, refresh, open a featured repository, or follow a public map link, the browser sends read-only GET requests to `api.github.com` and `raw.githubusercontent.com`. GitHub receives those repository/file requests and your network connection information. No token, local project content, or source changes are uploaded.
- **Snapshot memory.** The active project snapshot is held in page memory. There is no project database, account, or persisted workspace. The browser may cache immutable GitHub source responses according to its HTTP cache settings.
- **Text only.** Imported code is never executed. ZIP contents are not extracted onto your filesystem.
- **Explicit exclusions.** Dependency, build, data, and log directories are skipped, along with `.env*`, `profile.json`, and known credential files. The full rules are in [the importer](src/importer.js).
- **Limited redaction.** Recognized MCP host configurations retain key names and line positions while hiding values and comments. Ordinary source files and other configurations are not generally redacted; the exclusions are not a secret scanner.
- **Static distribution.** The production build bundles dependencies locally. Its Content Security Policy permits data connections only to GitHub's API/raw-source hosts and OpenRouter. Loading the app also fetches its application assets from the host.

See [SECURITY.md](SECURITY.md) for security reporting.

## Limits worth knowing

| Resource | Limit |
| --- | --- |
| Compressed ZIP | 50 MiB |
| Selected source files | 2,000 |
| Individual source file | 1 MiB; larger files are skipped |
| Total selected text | 20 MiB |
| ZIP or GitHub tree entries | 50,000 |
| GitHub branch choices | 1,000 |

When a project exceeds the analysis budget, the app loads agent documents and manifests first, then implementation files. A **Partial map** notice reports deferred files, with paths in **Analysis details**. The original file and memory limits still apply; the import APIs also retain strict mode for callers requiring complete input.

Source text and ZIP filenames must be UTF-8. Standard Store/Deflate ZIPs are supported; encrypted, multipart, and ZIP64 archives are not. ZIP symbolic links are skipped, and invalid or duplicate source paths are rejected.

GitHub connections use the anonymous public API quota, which is shared by requests from your IP address. A connection uses several API metadata requests; source files are read from the raw-source host. If the quota is exhausted, wait for the indicated reset. See [GitHub's rate-limit documentation](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api). Truncated GitHub trees are rejected rather than displayed as complete; symlinks and submodules are skipped.

The overview adapts to the viewport, up to 36 objects, and gives each object type an entry before filling the remaining space. Focus shows up to 14 neighbors (6 on narrow screens). The explorer has **Show more**, and the inspector retains every relationship. Skills and agents precede scripts; test and example definitions are labeled and ordered after project definitions within each type.

Code-defined Agent constructors, Go/Rust tools, computed registrations, and cross-file receiver flow are not yet modeled. Counts include source definitions in tests and examples, not only runtime-exposed capabilities.

This version does not provide a complete call graph, runtime traces, dependency-injection resolution, dynamic registration discovery, or a guaranteed change-impact analysis. JavaScript import resolution is limited to project-relative paths. Reimport local files or refresh the connected GitHub branch after changes. Source editing, automatic watching, private-repository authorization, and writing back to GitHub are not implemented.

## Develop and self-host

```sh
npm test
npm run build
```

The static build is written to `dist/`. Serve that directory over HTTP(S), either at the origin root or under a path such as `/project-map/`. Asset URLs are relative. End users need only a browser. There is no application backend to deploy.

| File | Responsibility |
| --- | --- |
| [`src/importer.js`](src/importer.js) | ZIP/folder input, exclusions, path validation, and resource limits |
| [`src/github.js`](src/github.js) | Public repository/branch discovery and commit-pinned cloud source reads |
| [`src/analyze.js`](src/analyze.js) | Deterministic extraction and evidence-bearing relationships |
| [`src/worker.js`](src/worker.js) | Background decompression and analysis |
| [`src/sharing.js`](src/sharing.js) | Public map routes and versioned graph export |
| [`src/model.js`](src/model.js) | Object types, ordering and source context |
| [`src/main.js`](src/main.js) | Import lifecycle, progress, cancellation, and UI integration |
| [`src/ui.js`](src/ui.js), [`src/style.css`](src/style.css) | Canvas navigation, object browser, and source inspector |
| [`src/demo.js`](src/demo.js) | Synthetic example files |
| [`tests/`](tests/) | Import, parser, and DOM behavior tests |

Evaluate a real checkout with `npm run benchmark -- /path/to/repository owner/repo expected-commit`. The command reads accepted files without executing project code and prints counts, parse failures and timings. See the [pinned corpus and before/after results](docs/quality-report.md).

The parsers use Babel, Lezer Python, YAML, and smol-toml; ZIP handling uses fflate. The app uses native JavaScript modules and SVG, with esbuild for packaging.

## Contribute

See [CONTRIBUTING.md](CONTRIBUTING.md) for setup and the contribution workflow. Useful contributions include small parser adapters, reproducible missing-link cases, clearer graph interactions, and accessibility improvements.

For parser changes, include a minimal synthetic fixture and test both the discovered object and its evidence location. Document unsupported cases rather than guessing relationships. For UI changes, check both languages in empty, importing, loaded, and failed-import states, including a narrow viewport. See the [interface design notes](docs/interface-design.md) for the design approach and reviewed skills. Keep private project content out of fixtures, screenshots, and issues.

## Roadmap

Directions for future work; these are not implemented features:

- More registration adapters and language coverage, backed by source evidence and fixtures.
- Saved layouts and offline workspace snapshots.
- Snapshot comparisons to inspect how a project's structure changes.

## License

[MIT](LICENSE).
