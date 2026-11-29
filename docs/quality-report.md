# Public-product quality report

Reviewed 2026-11-28. These checks describe the current working tree. Production deployment status is recorded separately below; none of these checks establish adoption.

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

Published with the user's explicit authorization to [project-map-omega.vercel.app](https://project-map-omega.vercel.app/) under `witazhangs-projects/project-map`. Current deployment: `dpl_AN8zN7oD41KyXsq8nJfNyNLbjCBL`. `vercel.json` records the build command and output directory; `.vercelignore` excludes local credentials, tests, videos and development reports.

- Anonymous HTTPS request returns **200** and the app entry point.
- The final production build passes the four-width mouse-drag, reload, collapse/reopen and reset matrix above. Final local verification reports **65 tests passed** and a successful production build.
- The earlier production release passed 14 panel interaction checks and loaded `obra/superpowers` at `22f0b463e7a5e579904dd6211a520321035526f7`: **86 objects, 66 relations**, no displayed or page errors. Its public JS, CSS and Worker bytes matched an isolated production build. [Earlier production verification record](benchmarks/2026-11-28-production.json); this record predates the wide-breakpoint fix and is not a byte comparison for the current deployment.
- The project is connected to `WItaZhang/project-map` on GitHub. The Vercel deployment used the local working tree through Vercel CLI. The integrated source was subsequently committed as `124a1b3a18ca46f711b943c1bdf90848aba7293a` and pushed for [draft PR #1](https://github.com/WItaZhang/project-map/pull/1) and CI verification; that branch has not been merged into `main`.

The independent extension package in `extensions/vscode` now provides workspace scanning, isolated parsing, a real editor Webview, native source navigation, automatic refresh, cancellation and persisted view preferences. The `witazhang.project-map@0.1.0` pre-release VSIX has passed the publisher-confirmed release check, package-content/link audit and installation in an isolated VS Code profile. Its runtime bundle bytes match the local build. **38 extension unit tests pass**, and real macOS arm64 Extension Host integration passes on **VS Code 1.147.0 and the minimum 1.105.0**. The rendered Webview opened `src/server.py` at line 5 in the native editor. Real VS Code visual checks passed at 1920 pixels in light and dark themes and 500 pixels in the dark theme: no document overflow or page errors, source actions remained usable, and actual panel widths changed from 255 / 365 to 345 / 445 pixels. [Rendered editor measurements](benchmarks/2026-11-28-vscode-rendered.json). This records the checked theme/width combinations, not every VS Code theme.

The extension's **four CI jobs passed** at commit `124a1b3a18ca46f711b943c1bdf90848aba7293a`: Windows, macOS and Ubuntu with stable VS Code, plus Ubuntu with the minimum **1.105.0**. Every job completed verification, real Extension Host integration, VSIX packaging and artifact upload. [Extension CI run](https://github.com/WItaZhang/project-map/actions/runs/46213836553); [recorded jobs and results](benchmarks/2026-11-28-vscode-ci.json).

Remote SSH, WSL, virtual file-system providers and browser-only vscode.dev remain unverified. The GitHub `marketplace` environment is configured for `main` only, with no required reviewers. Marketplace publisher **WitaZhang (`witazhang`)** has been created, and the account's Owner role was verified in Marketplace. The package now uses `witazhang.project-map`; the integration fixture retains its stable local identity. The Marketplace Trusted Publishing policy is active for `WItaZhang/project-map`, `vscode-publish.yml` and the `marketplace` environment; its first use is still pending. The extension has not been submitted or published. The [updated VS Code assessment](vscode-release-assessment.zh-CN.md) records the remaining release gates.

## Limits and product evidence

This corpus favors the Claude/MCP ecosystem and has no hand-labeled recall oracle. Some Skills legitimately describe workflows without naming local tools. Dynamic names, cross-file instance flow, code-defined Agent constructors and Go/Rust are not modeled. A partial map must not be used as an exhaustive inventory. Configuration identities remain separate from source instances.

The app is a read-only static explorer, not a runtime permission auditor or security scanner. Private GitHub authorization, billing, runtime traces, saved workspaces and snapshot comparisons are outside this pass. Public usage, repeat use and willingness to pay have not been measured. The release branch has been committed and pushed for PR verification; no community launch announcement has been made.
