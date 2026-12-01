# Project Map

**用一张可操作的地图，理解 Agent 项目的能力与实现。**

[在线体验](https://witazhang.github.io/project-map/) · [观看视频](#观看完整演示) · [English](README.md) · [演示指南](docs/demo.md) · [参与贡献](CONTRIBUTING.md) · [MIT 许可证](LICENSE)

Skill、Agent、工具、MCP 配置和实现代码往往散落在仓库各处。Project Map 把它们放到同一张画布上，让你从产品能力出发找到源文件，并核对每条关系的依据。

连接公开 GitHub 仓库，或导入项目文件夹与 ZIP，即可在浏览器中解析。**基础分析无需模型或 API Key。** 名称和描述来自源码元数据、docstring 与静态字符串。可选的「加强版」使用你自己的 OpenRouter Key，建议按业务职责归纳模块。

**当前状态：**只读源码浏览工具，支持**中文和英文**，可在顶栏随时切换，保留当前浏览位置。内置 Career Agent 是合成示例；首页也能直接打开真实公开仓库。

[质量报告与固定语料评测](docs/quality-report.md)

[VS Code 扩展](extensions/vscode/README.md)可在编辑器中浏览当前工作区、点击证据跳转源码行，并在保存文件后刷新地图。可从 [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=witazhang.project-map) 安装 `witazhang.project-map` 稳定版本。点击左侧活动栏的 Project Map 图标，再选择项目文件夹即可打开地图；也可在 `extensions/vscode` 中独立构建并安装 VSIX。

## 观看完整演示

导入项目或连接 GitHub，沿着 Skill 与工具的关系找到实现代码。

https://github.com/user-attachments/assets/be20986b-0f6f-4c2b-9f30-5de3bb53abf5

[下载中文 MP4](https://github.com/WItaZhang/project-map/releases/download/v0.3.0/project-map-walkthrough-zh.mp4) · [English video](README.md#watch-the-walkthrough) · [下载英文 MP4](https://github.com/WItaZhang/project-map/releases/download/v0.3.0/project-map-walkthrough-en.mp4) · [可编辑视频工程](video/README.md)

<details>
<summary>查看动图预览</summary>

![Project Map 中文操作演示动图](docs/assets/project-map-demo.gif)

</details>

## 在线体验

[打开 Project Map](https://witazhang.github.io/project-map/)，点击「**打开示例**」或示例地图中的对象即可体验。也可以点击「**GitHub 仓库**」，或选择本地 ZIP 与文件夹。

顶栏「**中文 / EN**」可即时切换整个界面。首次跟随浏览器语言，之后记住本机选择。项目名称、原始描述和代码保留原文。

### 连接 GitHub

1. 在欢迎页点击「**GitHub 仓库**」，或选择「**导入项目 → 连接 GitHub**」。
2. 粘贴 `https://github.com/owner/repo` 或 `owner/repo`，点击「**读取仓库**」。
3. 选择分支，点击「**连接仓库**」。应用直接读取 GitHub 云端目录和支持的源文件，无需你先下载 ZIP 或克隆仓库。
4. 在地图中探索项目。侧栏显示分支与 commit；「**在 GitHub 查看**」会打开同一 commit 下的对应源码行。
5. 把代码修改推送到 GitHub 后，点击「**从 GitHub 刷新**」读取分支的最新状态。

GitHub 是项目的数据来源，分析在浏览器中进行；每次读取都固定到同一个 commit。当前无需登录即可连接公开仓库，不会自动监听变化、写入提交或建立云端工作区。

### 用加强版探索业务模块

打开项目后，点击顶栏「**加强版**」，填写自己的 OpenRouter API Key。面板提供[获取 Key](https://openrouter.ai/settings/keys)、[充值](https://openrouter.ai/settings/credits)和[模型价格](https://openrouter.ai/models)入口。先查看将发送的完整元数据预览，勾选本次授权，再点击「**生成业务模块**」。

结果按业务职责对已有对象分组，每组标明「AI 推断」，点击成员即可返回原图定位。AI 不补调用边，也不修改源码解析出的地图；更新项目会清除这些建议。

Key 仅保留在当前窗口内存，可随时清除。请求直接发给 OpenRouter 及所选模型提供方，只包含预览中的名称、相对路径、描述、类型和静态关系，不发送完整源码文件及配置值。最多发送 300 个对象、600 条关系和 60 KiB 元数据，截断会提前提示。元数据仍可能包含私有项目信息，请检查预览。费用由你的 OpenRouter 账户承担，不会自动重试；取消不能退回提供方已处理的费用。基础分析始终可独立使用。

## 本地体验

开发环境需要 **Node.js 22 LTS（22.18+）或 24.11+**和 npm。在本仓库目录运行：

```sh
git clone https://github.com/WItaZhang/project-map.git
cd project-map
npm ci
npm run dev
```

打开 **http://127.0.0.1:4173**，点击「**打开示例**」。体验示例无需准备项目、注册账号、配置模型密钥或安装 Python。

查看本地项目时，选择「**导入项目 → 选择 ZIP 文件 / 选择项目文件夹**」，也可以直接把 ZIP 拖入应用。浏览器需要支持 ES module Web Worker；如果没有文件夹选择功能，可以使用 ZIP。

## 从能力找到实现

用内置 Career Agent 示例走完一次完整流程：

1. **从 Skill 进入。** 在左侧列表或画布选择 `discover-jobs`，地图会聚焦它的一跳邻居。
2. **核对关系。** 在「**关系**」中找到 `search_jobs`，点击「**出处**」。检查器会展示 `SKILL.md` 中对应的引用、路径和行号，并标明它来自显式声明还是正文提及。
3. **定位实现。** 选择 `search_jobs` 工具节点，进入「**源码**」，查看 `src/server.py` 中高亮的定义位置。复制相对 `路径:行号`，即可在自己的编辑器中定位。
4. **浏览周边结构。** 按名称、原始描述或路径搜索，用类型筛选缩小范围，在「**全览**」和「**聚焦**」之间切换。画布支持平移、缩放、拖动节点和适应视图。
5. **在编辑器中修改，再刷新。** 本地项目重新导入；连接的仓库在推送后点击「**从 GitHub 刷新**」。地图反映一次读取的快照，不会写入源码或自动监听变化。

## 分享与导出

侧栏「分享地图」会复制固定到具体提交和所选对象的公开仓库链接。打开链接后重新建立同一份快照，浏览器前进后退可切换对象；「从 GitHub 刷新」才会推进到分支的新提交。也可以使用 `#github/owner/repo` 这样的仓库入口链接。

「导出 JSON」保存带版本号的结构图（`schemaVersion: 1`），包含对象、关系、证据和仓库来源，不包含完整源码文件，但保留证据片段和相对路径。它供其他工具读取，不是离线工作区备份。本地导入不会生成公开分享链接。

首页提供真实公开仓库的一键入口，也保留无需网络的合成示例。

## 能识别什么

解析依靠明确的语法和少量适配规则。识别出某个框架的文件，不代表完整支持该框架。

| 输入 | 提取的对象与关系 | 当前范围 |
| --- | --- | --- |
| `SKILL.md` | Skill 名称、描述、声明的工具，以及文档、工具、脚本引用 | YAML frontmatter、明确的脚本路径及 Skill 目录内唯一的脚本文件名；保留引用原文与行号 |
| Agent Markdown | Agent 定义、声明或提及的工具 | `agents/` 下的 Markdown，包含 Claude、Codex、Copilot 和插件 Agent；部分名称匹配的 Codex TOML 适配文件 |
| Python | 脚本、docstring、项目内导入、装饰器工具和可识别的 MCP 服务实例 | 嵌套 `@receiver.tool(...)`、导入的 OpenAI `@function_tool`、LangChain / Claude SDK `@tool` 别名与名称覆盖，以及 `Toolbox` 适配 |
| JavaScript / TypeScript | 脚本、相对导入、工具注册和可识别的 MCP SDK 服务实例 | 函数内 MCP 注册、本地静态常量、Claude SDK 内联工具、命名的 OpenAI / LangChain 工具工厂、导出的 `tool(...)` 对象；服务绑定遵守词法作用域 |
| Shell 脚本 | 文件级脚本节点与文档引用 | `.sh`、`.bash`、`.zsh`、`.ps1`；`scripts/` 或 `bin/` 下具有已识别解释器 shebang 的无扩展名文件；不执行脚本或解析 shell 调用图 |
| 插件与指令 | 插件组件、命令、Hook、入口指令与本地文件引用 | `.claude-plugin/plugin.json`、本地 marketplace 条目、`commands/`、`hooks.json`、`AGENTS.md`、`CLAUDE.md` |
| MCP 宿主配置 | 配置节点和声明的服务条目 | `.mcp.json`、`mcp.json`、`.codex/config.toml`、`.claude/settings.json` 中的 `mcpServers` 或 `mcp_servers` |
| 项目配置 | 可定位和查看的配置源文件入口 | 根目录 `package.json`、`pyproject.toml`，以及 `config/`、`configs/`、`settings/` 直接下属的 JSON/YAML/TOML 文件 |

「脚本 / Script」表示一个源文件；业务模块可以跨越多个脚本。基础扫描保留源码中的描述，缺失时留空；业务模块归纳在可选的加强版面板单独展示。JSON 导出的脚本节点保留 `kind: "module"` 以兼容现有消费者，这个旧标识表示文件，不表示业务模块。

Skill 中的 `python -m package` 命令可连接到已导入的 `package.py` 或 `package/__main__.py`，也支持唯一匹配的 `src/` 布局、Python 版本后缀，以及 `uv run` / `poetry run` 包裹。这是基础分析中的文本入口引用，不推断子命令内部调用哪些函数，无需加强版或 API Key。

### 每条边都有依据

关系附带源路径、行号，以及可获取的证据原文。

| 依据 | 含义 |
| --- | --- |
| 静态源码 | 源文件中存在可识别的导入、注册或实现位置。 |
| 显式声明 | 指令或配置明确列出了某个工具或服务。 |
| 目录约定 | 组件位于插件的标准目录中，表示结构归属，不代表执行。 |
| 文本引用 | 指令提到了另一个已识别对象，不代表实际执行。 |
| 注册适配候选 | 受支持的注册模式把候选工具关联到服务；运行配置可能只暴露其中一部分。 |

配置中的 MCP 端点与代码中的服务实例分别保留身份，同名也不会自动合并。应用不会启动或连接它们。名称有歧义、或使用不支持的动态注册时，可能不建立关系。

## 隐私与执行边界

- **本地导入。** ZIP 解压和基础分析在浏览器 Web Worker 中进行，文件夹通过浏览器文件选择器读取。基础分析不上传本地项目内容，不发起模型或 MCP 请求。
- **可选加强版。** 只有确认元数据预览并授权后，浏览器才直接请求 OpenRouter；没有 Project Map 分析服务器。路由排除标记为收集数据用于训练的提供方，但不保证零保留，详见 [OpenRouter 数据政策](https://openrouter.ai/docs/guides/privacy/provider-logging)。Key 与 AI 建议不写入浏览器存储或 JSON 导出。
- **GitHub 连接。** 在连接、刷新、打开首页真实项目或访问地图分享链接时，浏览器向 `api.github.com` 和 `raw.githubusercontent.com` 发起只读 GET 请求。GitHub 会收到仓库、文件请求及你的网络连接信息；应用不上传 token、本地项目内容或源码修改。
- **快照内存。** 当前项目快照保存在页面内存中，没有项目数据库、账号或持久化工作区。浏览器可能按 HTTP 缓存设置保留固定 commit 的 GitHub 源文件响应。
- **按文本读取。** 不执行导入的代码，也不把 ZIP 内容解压到你的文件系统。
- **明确排除。** 跳过依赖、构建、数据、日志目录，以及 `.env*`、`profile.json` 和已知凭据文件。完整规则见[导入器](src/importer.js)。
- **有限脱敏。** 已识别的 MCP 宿主连接配置保留键名和行位置，隐藏值与注释。普通源码和其他配置不做通用脱敏；这些排除规则不等于密钥扫描器。
- **静态发布。** 生产构建将依赖打包为本地资源，内容安全策略仅允许向 GitHub API、原始源码域名及 OpenRouter 建立数据连接。打开应用时还会从托管方加载应用资源。

安全问题的报告方式见 [SECURITY.md](SECURITY.md)。

## 已知限制

| 资源 | 上限 |
| --- | --- |
| 压缩 ZIP | 50 MiB |
| 选中的源文件数 | 2,000 |
| 单个源文件 | 1 MiB；超过则跳过 |
| 选中的文本总量 | 20 MiB |
| ZIP / GitHub 目录条目 | 50,000 |
| GitHub 分支选项 | 1,000 |

超过解析预算时，应用优先载入 Agent 文档和清单，再读取实现文件。「部分地图」提示会显示未载入数量，可在「解析详情」查看路径。原有文件和内存限制不变；导入 API 仍提供要求完整输入的严格模式。

源文本和 ZIP 文件名需要 UTF-8 编码。支持普通 Store/Deflate ZIP，不支持加密、分卷和 ZIP64。ZIP 符号链接会被跳过，无效或重复的源路径会被拒绝。

GitHub 连接使用公开 API 的匿名额度，同一 IP 地址发起的请求会共用额度。一次连接需要若干 API 元数据请求，源文件从原始源码域名读取。额度用完后请等待提示的恢复时间，详见 [GitHub 额度说明](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api)。应用会拒绝被 GitHub 截断的目录，避免把不完整结果当成完整项目；符号链接和子模块会被跳过。

全览根据屏幕大小绘制最多 36 个对象，优先给每种类型保留入口。聚焦最多显示 14 个邻居，窄屏为 6 个。左侧「显示更多」可访问全部对象，检查器保留完整关系列表。Skill 和 Agent 优先于脚本；测试与示例中的定义会标注，并在同类型项目定义之后显示。

尚未建模代码中的 Agent 构造器、Go/Rust 工具、计算得到的注册结果和跨文件服务实例流转。统计包含测试、示例中的源码定义，不等同于运行时暴露的能力数。

当前不提供完整调用图、运行时轨迹、依赖注入解析、动态注册发现或可保证完整的改动影响分析。JavaScript 导入关系只解析项目内相对路径。文件变化后需重新导入本地项目，或刷新已连接的 GitHub 分支。源码编辑、自动监听、私有仓库授权和向 GitHub 写回尚未实现。

## 开发与自行托管

```sh
npm test
npm run build
```

静态构建输出到 `dist/`。通过 HTTP(S) 提供该目录，支持站点根路径或 `/project-map/` 这样的子路径；构建资源使用相对路径。最终用户只需要浏览器，无需部署应用后端。

| 文件 | 职责 |
| --- | --- |
| [`src/importer.js`](src/importer.js) | ZIP/文件夹读取、排除规则、路径检查和资源限制 |
| [`src/github.js`](src/github.js) | 公开仓库和分支发现、固定 commit 的云端源码读取 |
| [`src/analyze.js`](src/analyze.js) | 确定性提取对象和带证据的关系 |
| [`src/worker.js`](src/worker.js) | 后台解压和分析 |
| [`src/sharing.js`](src/sharing.js) | 公开地图链接与带版本号的图导出 |
| [`src/model.js`](src/model.js) | 对象类型、排序与源码上下文 |
| [`src/main.js`](src/main.js) | 导入生命周期、进度、取消和 UI 对接 |
| [`src/ui.js`](src/ui.js)、[`src/style.css`](src/style.css) | 画布、对象浏览器和源码检查器 |
| [`src/demo.js`](src/demo.js) | 合成示例文件 |
| [`tests/`](tests/) | 导入、解析和 DOM 行为测试 |

用 `npm run benchmark -- /path/to/repository owner/repo expected-commit` 评测真实仓库。命令只读取文件，不执行目标代码，输出对象数、解析失败数和耗时。固定语料及前后对比见[质量报告](docs/quality-report.md)。

解析使用 Babel、Lezer Python、YAML 与 smol-toml，ZIP 处理使用 fflate。应用采用原生 JavaScript modules 和 SVG，由 esbuild 打包。

## 参与贡献

开发与提交流程见 [CONTRIBUTING.md](CONTRIBUTING.md)。欢迎补充小范围的解析适配、可复现的关系遗漏案例、画布交互与无障碍改进。

修改解析器时，请提供最小合成样例，同时测试对象识别和证据位置。对不支持的情况明确记录，避免猜测关系。修改 UI 时，请在中英两种语言下检查空状态、导入中、已加载和导入失败状态，并验证窄屏布局。界面设计方法和采用的 skill 见[设计记录](docs/interface-design.md)。测试样例、截图和 issue 中请勿包含私人项目内容。

## 后续方向

以下是后续计划方向，当前尚未实现：

- 更多有来源证据和测试样例的注册适配与语言支持。
- 保存布局与离线工作区快照。
- 比较项目快照，查看结构变化。

## 许可证

[MIT](LICENSE)。
