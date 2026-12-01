# Public-product quality report

Reviewed 2026-12-01. Latest release evidence is recorded first; earlier release evidence is preserved with its original date. None of these checks establish adoption or real-model grouping quality.

## 0.4.2: Navigation, script folders and bounded AI responses

The [0.4.2 publication workflow](https://github.com/WItaZhang/project-map/actions/runs/46565707126)
passed all four platform/version jobs and Marketplace publication at source commit
`358d62ebc8b169113582449499f0c1ed8e343e4f`. The [official stable VSIX](https://github.com/WItaZhang/project-map/releases/tag/vscode-v0.4.2)
is 258,672 bytes, SHA-256 `0c8585147534c59ab4279eb487d2ad1efa686274054522bc7b06e251946530c8`;
its seven runtime/notice/icon files match the reviewed candidate. The live Vercel
site passed seven production checks and all five build files matched the final
local build. A fresh default Marketplace install then returned stable 0.4.2,
without a version pin or pre-release option, and matched both official and candidate
runtime files. The user's existing default-profile installation was also updated
from the gallery to 0.4.2, with the same runtime bytes and all three observed map
workspace-state keys retained. An already running editor still needs
**Developer: Reload Window** to activate the installed update.

Back and Forward revisit objects and overview/focus views, preserving viewport,
positions, filters and inspector context in a bounded per-project history. Script
folders collapse in the list and overview; focus views and relationship evidence
still refer to the original files. Long paths preserve the filename and remain
inspectable in full. Directory presentation does not change graph exports or
claim business-module boundaries.

Optional AI grouping uses short request-local IDs with a constrained schema and
local mapping back to original objects. Output truncation, refusal, invalid JSON,
unknown or repeated members, oversized responses and provider errors now have
separate sanitized messages. The output limit remains 2,500 tokens, requests do
not retry automatically, and the preview is exactly the metadata sent. The user's
original generic error screenshot alone cannot establish its provider-side cause.
This follows the response and structured-output contracts documented by
[OpenRouter](https://openrouter.ai/docs/guides/features/structured-outputs).

Local validation passed **65 web tests, 38 extension tests, typechecking, both
builds, Extension Host integration and VSIX package validation**. All 13 original
test files retain their locked fingerprint. The 53 applicable external regression
probes cover navigation, grouping, compact paths, AI input/output mapping and
network/cancellation/timeout behavior. They are additional local evidence, not
new CI coverage. Real Chrome passed 17 enhancement/navigation checks with eight
mocked requests and two additional grouping checks; the packaged extension passed
real mouse evidence navigation, back/forward, light/dark themes and a 322px
Webview. Web layouts were also checked at 320px and 1440px. **No paid model request
was made.** [Machine-readable verification](benchmarks/2026-12-01-navigation-folders.json).

## 0.4.1: Python module command references

The [final patch workflow](https://github.com/WItaZhang/project-map/actions/runs/46558306296) passed all four platform/version jobs and Marketplace publication at commit `4bc4119d1f67c5b01982b78a6ef1b6e63e603eaf`. The [official stable VSIX](https://github.com/WItaZhang/project-map/releases/tag/vscode-v0.4.1) matches the reviewed candidate's runtime files. Vercel's five production files match the final local build; a synthetic ZIP imported through the live browser worker displayed the expected Skill-to-entry-script relation with its original command line. No model request or source upload was made during that browser check. A fresh default Marketplace installation then returned stable **0.4.1**, with runtime files matching the official package and reviewed candidate.

The 0.4.0 parser recognized file paths but missed instructions such as `python -m package`. This patch resolves a literal module operand to a unique imported module file or package `__main__.py`, including supported root/src layouts and `uv run` / `poetry run` wrappers. It keeps these links as textual evidence and does not infer which function handles a subcommand. This belongs to basic local analysis and needs no API key.

Validation passed 65 web tests, 38 extension tests, 62 existing script-reference probes, 32 new module-reference probes and 113 independent adversarial probes. The checks cover ambiguous paths, external links, dynamic operands, suffix truncation, misleading strings/heredocs, continuations and unsupported Python flags. The 13 original test files retain their locked fingerprint; new probes remain outside the repository. Private-workspace validation artifacts are kept local. [Patch evidence](benchmarks/2026-11-30-python-entrypoints.json).

Two additional fixed probes cover long-line performance and continuation parity. A 70 KiB adversarial line exposed repeated suffix matching; a linear tail scan reduced that local observation from about 1.45 s to 14 ms. This is a regression measurement, not a general latency guarantee. The final packaged editor was rechecked after the fix.

An installed update and the extension already running in an open VS Code window can differ. After updating, run **Developer: Reload Window** to activate the new parser. The map's **Enhanced / 加强版** toolbar button opens optional AI grouping; it does not control the deterministic Skill-to-script connections.

## 0.4.0: Scripts and optional business modules

The [0.4.0 release workflow](https://github.com/WItaZhang/project-map/actions/runs/46548437476) passed the four-platform/version verification matrix and Marketplace Trusted Publishing at source commit `12e024dea0674d23712f16c228c3a65a265706c7`. The official VSIX's seven runtime/notice/icon files match the reviewed local candidate. [Download the official stable VSIX](https://github.com/WItaZhang/project-map/releases/tag/vscode-v0.4.0). Vercel's five production files were independently fetched and matched to the final local build; the live bilingual Enhanced interface was checked without sending a model request. A fresh profile then installed **0.4.0** through the ordinary `code --install-extension witazhang.project-map` command, without a version pin, pre-release flag or local package. The installed extension is marked stable and its runtime files match the official VSIX and reviewed candidate.

File-level nodes are now called **Script**. Skill references recognize explicit paths, unique filenames within a Skill, shell scripts and supported extensionless scripts, retaining source lines. Ambiguous paths, external links and dynamic expressions remain unlinked. Graph IDs keep the legacy `module` kind for compatibility.

The optional **Enhanced** view uses a session-only OpenRouter key and per-request consent to a bounded metadata preview. AI suggestions group existing IDs into business modules; they do not add runtime-call evidence or change the source graph. Cancellation, refresh, switching roots and page disposal invalidate pending requests. A file-change debounce also blocks new generations before the next scan starts.

Local verification passed **65 web tests, 38 extension tests, 125 fixed external probes**, production builds, type checking, package validation and the real VS Code Extension Host integration. The 13 original test files retain their locked fingerprint. The new probes were kept outside the repository to respect that lock; they are additional evidence, not new CI coverage. A fresh profile installed the candidate VSIX and verified Activity Bar access, Script references, immediate invalid-key feedback, dark/light themes and a 402px-wide Webview without horizontal overflow. Installed runtime files match the candidate package. [Machine-readable evidence](benchmarks/2026-11-30-enhanced.json).

The final production browser build passed 17 UI checks under its real CSP, using seven mocked API responses: exact preview/payload matching, consent, source exclusion, account errors, cancellation, plain-text rendering, member navigation and memory-only keys. English and Chinese layouts were checked at 320px and 1440px with no horizontal overflow or page errors. Reloading cleared the key and consent.

Two unchanged real checkouts showed Skill→Script references increase from **0 to 7** in `obra/superpowers`, and **19 to 27** in `anthropics/skills`. All 15 additions were checked against the imported file and original source line; no previous references were lost, and both projects had zero parse failures. This comparison caught and fixed a regression in Markdown-emphasized script paths. It measures these specific source references, not recall or runtime execution. [Pinned corpus comparison and evidence](benchmarks/2026-11-30-script-corpus.json).

**No paid model request was made.** Success, balance errors, malformed responses and cancellation were tested with mocked service responses. Live model quality, real-account billing and provider availability remain unverified; the implementation does not promise correct business grouping. Request schemas use the common structural subset documented by [OpenRouter](https://openrouter.ai/docs/guides/features/structured-outputs), [OpenAI](https://developers.openai.com/api/docs/guides/structured-outputs) and [Gemini](https://ai.google.dev/gemini-api/docs/structured-output), with strict local validation.

## Previous extension release: 0.2.1 stable

**Project Map now has a native Activity Bar entry.** Open **Project Map → Workspace Maps**, then click a workspace root to open its map. Opening the sidebar alone leaves the editor unchanged and does not scan the project. Workspace changes refresh the root list; an empty window offers **Open Folder**.

The [0.2.1 release workflow](https://github.com/WItaZhang/project-map/actions/runs/46220689074) passed all four platform jobs and OIDC publication at commit `eb7994527098e17c8eab062f80ec60649834ec2d`. A fresh profile installed **witazhang.project-map@0.2.1** from Marketplace using the ordinary `code --install-extension witazhang.project-map` command, with no pre-release flag or pinned version. Its six runtime files and Activity Bar SVG match the official stable VSIX. [GitHub release](https://github.com/WItaZhang/project-map/releases/tag/vscode-v0.2.1): **236,013 bytes**, SHA-256 `2fb9724e12ca1169794244a7a90a5f70022aab7b627106dffd1f31404590df17`.

Local verification passed **65 web tests, 38 extension tests, typechecking, builds and real Extension Host integration**; all **13 frozen project test files** remain unchanged. A separately frozen fake-VS-Code probe failed before implementation and passed afterward, covering root rows, exact local/remote URI arguments, empty state, change events and resource disposal. This probe complements the real editor checks.

The installed candidate passed normal VS Code GUI checks: Activity Bar → single-click root → **5 objects / 5 relations**, visible Open/Refresh actions, an empty-workspace Open Folder action, and the shipped SVG icon in dark and light themes. The official package's runtime and SVG bytes match that candidate. A separate fresh profile passed the complete Marketplace GUI flow: ordinary **Install**, the expected first-publisher trust prompt, **Project Map** in the Activity Bar, then a single workspace-root click to show **5 objects / 5 relations** and **Map updated**. It used the stable gallery package without a local VSIX or extension development path, showed no missing-release error, and matched the official runtime and SVG bytes. Activation occurred on `onView:projectMap.workspaces`; clicking the icon alone did not open an editor. The isolated process was cleaned up. The updated README screenshot was captured natively at **1920 × 1080**, without interpolation. [0.2.1 release and sidebar evidence](benchmarks/2026-11-28-sidebar-release.json).

Version 0.2.0 introduced the stable channel and passed default Marketplace installation; 0.2.1 adds the native sidebar entry. The 0.1.0 pre-release evidence below is retained as history.

## What changed

- Real source patterns: nested MCP registrations, lexical JS/TS bindings and static constants, OpenAI / LangChain / Claude tool declarations, plugin agents, commands, hooks, entry instructions and explicit local resource references.
- Navigation: important object types precede modules, every type gets a canvas entry, the explorer can show all results, and narrow screens use their own focus layout.
- Import: oversized projects prioritize agent metadata within the existing 2,000-file / 20-MiB budget. Deferred paths and parse failures are visible. Strict importer mode remains available.
- Return and share: commit-pinned URLs restore a selected object; explicit refresh advances to branch HEAD. JSON exports include a schema version, provenance and evidence without full source files.
- First use: live public-repository examples, feedback, contextual starting points and bilingual copy. No dependencies added.

## Same-commit corpus

The same 12 checkouts were evaluated before and after. The original version loaded 9; the updated app loads 12, including 3 explicitly partial maps. “Linked Skills” includes textual references and plugin membership, not runtime calls. A dash means the original import was rejected, so no baseline tool count was measured.

| Repository | Commit | Import after | Tools before → after | Agents after | Commands after | Linked Skills after | Parse failures after |
| --- | --- | --- | --- | ---: | ---: | --- | ---: |
| PrefectHQ/fastmcp | `a337640` | 1,366 files | 202 → 1828 | 0 | 0 | 12 / 15 | 0 |
| anthropics/claude-agent-sdk-demos | `826b268` | 207 files | 0 → 2 | 1 | 5 | 4 / 6 | 0 |
| anthropics/claude-code | `92f0be4` | Partial: 2,000 files; 1,386 deferred | — → 0 | 0 | 3 | 0 / 0 | 0 |
| anthropics/claude-quickstarts | `4a4224b` | 567 files | 1 → 1 | 15 | 0 | 1 / 4 | 0 |
| anthropics/skills | `e4bb5d9` | 216 files | 0 → 0 | 3 | 0 | 10 / 20 | 0 |
| github/awesome-copilot | `93fc8b9` | Partial: 1,565 files; 1,836 deferred | — → 0 | 230 | 0 | 176 / 481 | 3 |
| microsoft/playwright-mcp | `2337aff` | 32 files | 0 → 0 | 0 | 0 | 0 / 0 | 0 |
| modelcontextprotocol/servers | `b502fd9` | 439 files | 0 → 53 | 0 | 0 | 11 / 11 | 0 |
| obra/superpowers | `22f0b46` | 157 files | 0 → 0 | 0 | 0 | 15 / 15 | 0 |
| openai/openai-agents-python | `6afdd47` | Partial: 1,477 files; 165 deferred | — → 660 | 0 | 0 | 15 / 18 | 0 |
| vercel-labs/agent-skills | `5a37a63` | 432 files | 0 → 0 | 0 | 0 | 6 / 9 | 0 |
| wshobson/agents | `c96b5f6` | 1,194 files | 0 → 0 | 199 | 103 | 185 / 185 | 0 |

Full hashes, input sizes, relationship counts and timings are in [the machine-readable results](benchmarks/2026-11-28.json). No target code was executed. Parser time on this machine ranged from 39 ms to 2.32 s; network and file reading are excluded. These are single-run observations, not latency guarantees. FastMCP's large tool count mostly reflects nested definitions in tests.

The remaining three syntax failures in `awesome-copilot` are Illustrator ExtendScript `.jsx` files using `#target illustrator`, which is outside the supported JS grammar. Their source modules remain inspectable and the failures are reported. The TypeScript generic/type-assertion and CommonJS return regressions are fixed.

### Reproduce

Use the commit from the JSON record; comparing moving branch heads is not equivalent:

```sh
npm run benchmark -- /path/to/checkout owner/repo FULL_COMMIT_SHA
```

The command verifies the optional commit, skips excluded directories and symlinks, reads through the folder importer, and prints metrics. Run it from this project, not from an untrusted checkout. Initial full-corpus before/after capture used the handoff harness in `../eval/real-repos/` with the same cached checkouts; the public benchmark command exposes the shared pipeline for future comparisons.

## Regression gate

```text
npm test && npm run build
ℹ tests 65
ℹ pass 65
ℹ fail 0
production build: exit 0
```

The original 52 cases pass. Thirteen new cases cover real syntax, nested registrations and shadowing, plugin/resource evidence, bounded imports, immutable routes, graph export and UI completeness. Regression failures were observed before implementation. The seven project test files were fingerprinted before implementation and remain unchanged since that lock. `.claude/verify.sh` is the executable project gate.

Local runtime: Node.js v26.13.1. The web test and build jobs also passed on Ubuntu with **Node 22 and 24** at commit `124a1b3a18ca46f711b943c1bdf90848aba7293a`. [Web CI run](https://github.com/WItaZhang/project-map/actions/runs/46213836506). The package engine declaration matches the installed Babel parser (`^22.18.0 || >=24.11.0`).

## Browser checks

![Updated welcome screen](assets/project-map-public-welcome.png)

- Loaded `obra/superpowers` from the live GitHub entry point with real network requests and a Web Worker.
- Selected `brainstorming`, followed its plugin/resource relationships, and verified commit-pinned GitHub source URLs.
- Reloaded its shared URL and restored the same selection; changed the node in the URL and used Back to restore the prior object.
- Copied the map link through the browser clipboard action.
- Exercised the native JSON download action and inspected its Blob: schema version 1, 86 nodes, 66 edges, the expected commit, and no full-source `files` field.
- Imported `examples/career-agent-demo.zip` through the actual file input and worker pipeline; the local snapshot clears the public URL and hides sharing.
- Checked Chinese and English product copy with original repository text preserved.
- Initial desktop and 390 × 844 inspection checked document-width overflow but missed text escaping individual SVG cards. That initial visual gate was insufficient; the follow-up below checks actual glyph bounds.
- DOM coverage verifies source highlighting, relation evidence, search, filters, pagination, language preservation, error retention, cancellation and export/share callbacks.

### Follow-up: text bounds and resizable panels

The reported demo reproduced two overflowing paths: the text ended at x = 207.95 inside a 198-wide card, beyond both its edge and the intended 13-pixel padding. Labels now use actual rendered width. Path elision retains the filename and as much of its parent path as fits. Full values remain available in the node tooltip and inspector. Emoji are segmented as graphemes; glyph measurement runs again when zoom changes because color-font bounds can change with rasterized size.

- Actual SVG bounding boxes: **18 states, 144 node checks, 576 text checks, zero overflow**. The matrix uses English/Chinese UI; 1368 × 900, 1024 × 768 and 390 × 844 viewports; fit, 18% and 280% zoom. Fixtures include wide/narrow Latin names, long CJK paths, combining accents and joined emoji.
- Real Chrome mouse/keyboard input: **14 checks passed** for both panel handles, persistence across reload and language changes, double-click reset, Escape cancellation, size limits, a 320-pixel minimum canvas, responsive drawers and restored widths after expanding the window. No page errors were emitted.
- `.claude/verify.sh`: **65 passed, 0 failed**, production build successful. All seven project test-file fingerprints still match; the browser checks are separate runtime verification and do not change that suite.

Detailed measurements: [layout and interaction evidence](benchmarks/2026-11-28-layout.json). Browser coverage is limited to the installed Orca browser and Chrome; Firefox and Safari have not been checked.

The initial interaction matrix missed the wide-desktop breakpoint. At `min-width: 1600px`, CSS hardcoded the grid columns to 255 and 365 pixels, overriding the width variables updated by dragging. A real mouse reproduction at 1920 pixels changed the requested widths to 338 and 450 while the visible panels stayed at 255 and 365. This explains the reported selectable boundary with no visible resize. Leaving the shared Orca tab at a narrow audit viewport was a separate mistake; restoring that viewport did not fix this defect.

The wide breakpoint now uses the same width variables as other desktop sizes, including when the inspector is collapsed. JavaScript defaults match the CSS defaults. An isolated Chrome context verified the final production build at **1599, 1600, 1920 and 2056 pixels** with real mouse input. Both panels resize, retain their widths after reload, remain adjustable after collapse/reopen, and reset on double-click. At 1920 pixels, the visible widths now change from **255 / 365 to 355 / 485**, matching the requested values; no page errors were recorded. [Final wide-panel measurements](benchmarks/2026-11-28-wide-panels.json).

## Production deployment

Published with the user's explicit authorization to [project-map-omega.vercel.app](https://project-map-omega.vercel.app/) under `witazhangs-projects/project-map`. Verified deployment: `dpl_4HNVE7eipgbgFJhQP7TrfDsDLzub`, status `READY`, from merged commit `56a88d4d0598b61e47b602709aa047ddab4b877b`. `vercel.json` records the build command and output directory; `.vercelignore` excludes local credentials, tests, videos and development reports.

- Anonymous HTTPS request returns **200** and the app entry point.
- The deployment after merge passes the **1599 / 1600 / 1920 / 2056**-pixel mouse-drag, reload, collapse/reopen and reset matrix, with no page errors. [Release and deployment evidence](benchmarks/2026-11-28-release.json). Final local verification reports **65 tests passed** and a successful production build.
- The earlier production release passed 14 panel interaction checks and loaded `obra/superpowers` at `22f0b463e7a5e579904dd6211a520321035526f7`: **86 objects, 66 relations**, no displayed or page errors. Its public JS, CSS and Worker bytes matched an isolated production build. [Earlier production verification record](benchmarks/2026-11-28-production.json); this record predates the wide-breakpoint fix and is not a byte comparison for the current deployment.
- The initial Vercel deployment used the local working tree. The integrated web app and extension were subsequently reviewed through [PR #1](https://github.com/WItaZhang/project-map/pull/1), merged into `main` as `56a88d4d0598b61e47b602709aa047ddab4b877b`, and deployed again from that merged source.

The independent extension package in `extensions/vscode` now provides workspace scanning, isolated parsing, a real editor Webview, native source navigation, automatic refresh, cancellation and persisted view preferences. The `witazhang.project-map@0.1.0` pre-release VSIX has passed the publisher-confirmed release check, package-content/link audit and installation in an isolated VS Code profile. Its runtime bundle bytes match the local build. **38 extension unit tests pass**, and real macOS arm64 Extension Host integration passes on **VS Code 1.147.0 and the minimum 1.105.0**. The rendered Webview opened `src/server.py` at line 5 in the native editor. Real VS Code visual checks passed at 1920 pixels in light and dark themes and 500 pixels in the dark theme: no document overflow or page errors, source actions remained usable, and actual panel widths changed from 255 / 365 to 345 / 445 pixels. [Rendered editor measurements](benchmarks/2026-11-28-vscode-rendered.json). This records the checked theme/width combinations, not every VS Code theme.

The extension's **four CI jobs passed** at commit `124a1b3a18ca46f711b943c1bdf90848aba7293a`: Windows, macOS and Ubuntu with stable VS Code, plus Ubuntu with the minimum **1.105.0**. Every job completed verification, real Extension Host integration, VSIX packaging and artifact upload. [Extension CI run](https://github.com/WItaZhang/project-map/actions/runs/46213836553); [recorded jobs and results](benchmarks/2026-11-28-vscode-ci.json).

The [official release workflow](https://github.com/WItaZhang/project-map/actions/runs/46214778500) reran all four platform jobs on merged commit `56a88d4d0598b61e47b602709aa047ddab4b877b`, then completed identity checks, Linux Extension Host integration, pre-release packaging, exact-package validation and OIDC publication. The log records publication of **witazhang.project-map 0.1.0** at **2026-11-29 02:15:31 UTC**. The official VSIX is **234,752 bytes**, SHA-256 `196d766ee29b11cfab8f3bbe251f2bfdaa1fb4c04a839d12b65fa7d706c05ba3`; its six runtime files match the locally validated build byte for byte. [Release evidence](benchmarks/2026-11-28-release.json).

The [Marketplace listing](https://marketplace.visualstudio.com/items?itemName=witazhang.project-map) is public: an anonymous request returned **200** at **2026-11-29 02:23:41 UTC**, and its README screenshot loaded. A fresh isolated VS Code profile installed **witazhang.project-map@0.1.0** directly from Marketplace using `--pre-release`; the installed runtime matches the official VSIX. Initial discovery and installation had briefly returned no result during Marketplace verification; that wait is resolved. A normal VS Code window without an extension development path then opened the installed extension, showed **5 objects and 5 relations**, navigated to `src/server.py:5:1`, and displayed all three extension settings. The same official VSIX is also available in the public [GitHub pre-release](https://github.com/WItaZhang/project-map/releases/tag/vscode-v0.1.0), published at **2026-11-29 02:24:41 UTC**. Remote SSH, WSL, virtual file-system providers and browser-only vscode.dev remain unverified. The GitHub `marketplace` environment permits only `main` and has no required reviewers; Trusted Publishing binds the confirmed `witazhang` publisher to this repository, workflow and environment. The [updated VS Code assessment](vscode-release-assessment.zh-CN.md) records the current status.

## Limits and product evidence

This corpus favors the Claude/MCP ecosystem and has no hand-labeled recall oracle. Some Skills legitimately describe workflows without naming local tools. Dynamic names, cross-file instance flow, code-defined Agent constructors and Go/Rust are not modeled. A partial map must not be used as an exhaustive inventory. Configuration identities remain separate from source instances.

The app is a read-only static explorer, not a runtime permission auditor or security scanner. Private GitHub authorization, billing, runtime traces, saved workspaces and snapshot comparisons are outside this pass. Public usage, repeat use and willingness to pay have not been measured. PR #1 is merged, Marketplace installation is verified, and the GitHub pre-release is public; no community launch announcement has been made.
