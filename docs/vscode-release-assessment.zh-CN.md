# Project Map：VS Code 扩展实现与上架状态

## 当前正式版本：0.2.1

更新日期：2026-11-28。**左侧活动栏现有 Project Map 入口**：打开 **Workspace Maps** 后单击工作区根目录即可进入地图，无需先打开命令面板。只打开侧栏不会抢占编辑器或开始扫描；工作区目录变化会刷新列表，空窗口提供 **Open Folder**。

提交 `eb7994527098e17c8eab062f80ec60649834ec2d` 的[正式发布工作流](https://github.com/WItaZhang/project-map/actions/runs/46220689074)已通过四组平台矩阵并完成 OIDC 发布。全新配置使用普通 `code --install-extension witazhang.project-map`，**不带预发布参数、不指定版本**，已从 Marketplace 成功安装 **0.2.1 正式版**。安装后的六个运行时文件和活动栏 SVG 与正式包一致。[GitHub 正式版本](https://github.com/WItaZhang/project-map/releases/tag/vscode-v0.2.1)已公开：安装包 **236,013 字节**，SHA-256 `2fb9724e12ca1169794244a7a90a5f70022aab7b627106dffd1f31404590df17`。

本轮 **65 项网页测试、38 项扩展测试、类型检查、构建及真实 Extension Host 集成验证均通过**，13 个冻结项目测试文件保持原样。独立于仓库测试的 fake-vscode 探针在实现前失败、锁定后通过，覆盖本地/远程 URI 参数、同名目录、根目录增删、空状态、资源释放及无扫描副作用；它不替代真实编辑器验收。

普通 VS Code 中安装候选包的 GUI 已通过：活动栏 → 单击根目录 → **5 个对象、5 条关系**，Open/Refresh 操作可见，空工作区有 Open Folder，深浅主题均使用实际 SVG 图标。正式包的运行时和 SVG 与该候选包逐字节一致。**另一个全新配置已通过完整商店 GUI 流程：普通 Install → 正常首次发布者信任确认 → Project Map 活动栏 → 单击工作区根目录 → 5 个对象、5 条关系及 Map updated。** 安装来源为 gallery 正式渠道，没有使用预发布、本地 VSIX 或开发模式，也没有出现找不到正式版本错误；实际运行时和 SVG 与正式包匹配。激活事件为 `onView:projectMap.workspaces`，单击图标本身不会自动打开编辑器；隔离进程已清理。 新 README 截图为原生 **1920 × 1080**，没有插值放大。[0.2.1 发布及侧栏证据](benchmarks/2026-11-28-sidebar-release.json)。

0.2.0 已修复仅有预发布渠道导致默认安装找不到版本的问题，普通 Marketplace 安装验证通过；0.2.1 在正式渠道增加原生侧栏入口。Remote SSH、WSL、虚拟文件系统及 vscode.dev 仍未实测。

## 0.1.0 首次发布证据（历史）

以下保留首次预发布的版本号、提交、哈希与验收范围，不能作为 0.2.1 新增交互的验证记录。

更新日期：2026-11-28。扩展已随 [PR #1](https://github.com/WItaZhang/project-map/pull/1) 合并到 `main`，提交为 `56a88d4d0598b61e47b602709aa047ddab4b877b`。`witazhang.project-map` **0.1.0 预发布版本**的正式 OIDC 发布工作流已成功完成。[Marketplace 页面](https://marketplace.visualstudio.com/items?itemName=witazhang.project-map)现已公开返回 **200**，README 截图加载成功；全新隔离配置已直接从 Marketplace 成功安装 **0.1.0 预发布版本**，安装后的运行时与正式 VSIX 一致。[GitHub 预发布版本](https://github.com/WItaZhang/project-map/releases/tag/vscode-v0.1.0)也已公开，提供同一份正式安装包。

## 已完成的产品流程

打开工作区 → 执行 **Project Map: Open Workspace Map** → 浏览 Skill、Agent、Tool、MCP 及关系证据 → 跳转到原生编辑器的源码行 → 保存文件后刷新地图。使用时不需要 API key、模型服务或额外本地服务。

扩展面向桌面 VS Code **1.105.0 及以上版本**。解析器与地图组件以带来源记录的快照收进扩展包；构建不依赖旁边的网页仓库。扩展宿主、解析 Worker、Webview 脚本与样式分别打包，运行时依赖和第三方许可证随包分发。

| 能力 | 实现与验证状态 |
| --- | --- |
| 扩展入口 | 命令面板、文件夹上下文入口、刷新和工作区目录选择已实现。多根工作区每次分析一个选定目录。 |
| 工作区读取 | 使用 `workspace.fs` 与 URI，过滤依赖、生成文件和敏感配置，跳过符号链接；限制文件数、单文件大小、总读取量及遍历量，读取失败和预算不足会显示部分分析状态。 |
| 独立解析 | 在扩展侧 Worker 中运行，具备超时、取消和资源限制；不执行被分析项目的代码。 |
| 源码导航 | Webview 传递经过校验的对象或证据标识；宿主根据当前快照解析 URI 和行号，拒绝过期结果或任意路径注入。 |
| 更新与恢复 | 保存、创建、重命名和删除触发去抖刷新；过期分析不能覆盖新结果。关闭面板会清理任务和监听；重开可恢复视图偏好。当前采用完整快照重新分析，尚非增量索引。 |
| 地图与主题 | 可拖动左右面板、搜索、筛选、关系证据、中英文界面与 VS Code 主题变量已接入。真实 VS Code 中已验证 1920 像素浅色/深色及 500 像素深色布局、实际拖拽和源码点击；没有发现页面溢出或运行错误。 |
| 数据边界 | 不调用外部分析服务、不发送遥测；Webview 禁止网络连接。导出通过原生保存对话框完成，导出包含对象、路径和证据，可能含源码片段。 |
| 构建与发布 | 已具备 VSIX 打包、图标、README、隐私说明、许可证、包内容审计、跨平台 CI 及手动 OIDC 发布工作流。默认发布校验拒绝临时 publisher。 |

## 已获得的验证证据

- 扩展 **38 项单元测试通过**。网页原有 **65 项测试及生产构建通过**；两者独立，网页测试不替代编辑器集成验证。
- 提交 `124a1b3a18ca46f711b943c1bdf90848aba7293a` 的 **4 个扩展 CI job 全部通过**：Windows、macOS、Ubuntu 上的 stable VS Code，以及 Ubuntu 上的最低版本 **1.105.0**。每个 job 均实际完成类型检查/单元测试/构建、Extension Host 集成验证、VSIX 打包和产物上传。[扩展 CI 记录](https://github.com/WItaZhang/project-map/actions/runs/46213836553)。同一提交的网页在 Ubuntu 上通过 **Node 22 / 24** 两组测试与构建。[网页 CI 记录](https://github.com/WItaZhang/project-map/actions/runs/46213836506)。平台与 job 结果已归档到[机器可读记录](benchmarks/2026-11-28-vscode-ci.json)。
- 在 **macOS arm64** 的真实 **VS Code 1.147.0** 和最低版本 **1.105.0** 中，Extension Host 集成验证均通过，涵盖激活、真实工作区扫描与解析、源码导航、路径注入拒绝、文件创建/保存/重命名/删除、过期结果拒绝、目录切换、面板重开及不执行项目代码。
- 真实 Webview 已呈现地图，并通过点击在原生编辑器打开 `src/server.py` 的 **第 5 行**。1920 像素浅色/深色与 500 像素深色布局均通过；左右面板实际从 **255 / 365** 拖动到 **345 / 445** 像素，零页面溢出、零运行错误。[原生编辑器验证数据](benchmarks/2026-11-28-vscode-rendered.json)。这些证据限于所列主题和宽度。
- 正式身份的预发布 VSIX 已在独立临时 VS Code 配置中成功安装为 `witazhang.project-map@0.1.0`。`RELEASE_PUBLISHER=witazhang` 发布校验检查了同一 VSIX，包内预发布标记、身份、文件清单及 README 链接均通过。此前临时身份的候选包也完成过隔离安装验证。
- 合并提交的[正式发布工作流](https://github.com/WItaZhang/project-map/actions/runs/46214778500)重新通过全部 **4 组平台矩阵**，随后完成 Linux Extension Host 集成、发布身份检查、预发布打包、实际 VSIX 校验及 OIDC 上传。日志记录成功发布时间为 **2026-11-29 02:15:31 UTC**。正式产物 **234,752 字节**，SHA-256 为 `196d766ee29b11cfab8f3bbe251f2bfdaa1fb4c04a839d12b65fa7d706c05ba3`，六个运行时文件与本地验收构建逐字节一致。[发布证据](benchmarks/2026-11-28-release.json)。

公开安装后还使用普通 VS Code 窗口验证了实际安装的扩展，未传入 `extensionDevelopmentPath`：地图显示 **5 个对象、5 条关系**，原生编辑器跳转到 `src/server.py:5:1`，设置筛选 `@ext:witazhang.project-map` 显示 Auto Refresh、Exclude、Refresh Delay 三项配置。公开页面确认时间为 **2026-11-29 02:23:41 UTC**，GitHub 预发布公开时间为 **02:24:41 UTC**。以上结果与正式安装包哈希一并记录在[发布证据](benchmarks/2026-11-28-release.json)。

集成运行器使用固定测试 publisher 身份加载实际构建产物；正式包的 publisher 和内容由独立发布校验检查。可公开复核的运行日志见上方正式发布工作流。

网页侧另一个已定位并修复的缺陷是：宽度达到 1600 像素时，CSS 固定的 255 / 365 像素网格列覆盖了拖拽变量，因此手柄能选中但面板不变。合并后的 Vercel 部署 `dpl_4HNVE7eipgbgFJhQP7TrfDsDLzub` 已处于 **READY**，在 **1599、1600、1920、2056 像素**再次通过真实鼠标拖拽、重载恢复、折叠/展开和双击复位，零页面错误。[合并后发布与宽屏验证数据](benchmarks/2026-11-28-release.json)与[完整网页质量报告](quality-report.md)记录了范围及限制。

## 发布状态与剩余验证

| 发布项 | 剩余工作与边界 |
| --- | --- |
| 正式发布包 | 已使用 `witazhang` 身份生成并成功上传 0.1.0 预发布 VSIX；同一个上传包通过默认发布校验，六个运行时文件与本地验收构建一致。 |
| 发布时的回归门槛 | 正式合并提交的 Windows、macOS、Ubuntu stable 及 Ubuntu 1.105.0 矩阵已全部通过；发布 job 在完整矩阵成功后执行并通过。 |
| Marketplace 公开安装 | 匿名页面返回 200 且 README 截图加载成功；实际通过 Marketplace CLI 安装 0.1.0 预发布版本，运行时与正式 VSIX 一致。初次验证等待已结束。 |
| 安装后的真实运行 | 普通 VS Code 非开发模式中加载成功，显示 5 个对象、5 条关系；源码跳转到第 5 行，三项扩展设置可用。 |
| GitHub 安装包 | `vscode-v0.1.0` 预发布已公开，附件与正式 Marketplace VSIX 的大小和 SHA-256 一致。 |
| 远程与浏览器 | Remote SSH、WSL 和虚拟文件系统尚未实测；URI 设计提供适配基础，不能当作兼容性结论。vscode.dev 尚未验证，也不是首版发布目标。 |
| Marketplace 身份 | `witazhang` 已注册成功，Owner 角色已确认；manifest 已使用 `witazhang.project-map`。集成测试保留固定夹具身份，正式包身份由独立发布校验检查。 |
| 发布授权 | GitHub `marketplace` 环境仅允许 `main`，没有额外审核人。绑定 `WItaZhang/project-map`、`vscode-publish.yml` 与 `marketplace` 环境的 Trusted Publishing 策略已首次成功使用，OIDC 上传完成。 |

本地候选包可通过 VS Code 的 **Extensions: Install from VSIX…** 安装。构建和完整开发说明见 [扩展 README](../extensions/vscode/README.md) 与 [贡献指南](../extensions/vscode/CONTRIBUTING.md)，以下命令在 `extensions/vscode` 内运行。`RELEASE_PUBLISHER=witazhang npm run release:check -- artifacts/project-map-0.1.0.vsix` 检查实际发布身份及包内容。`--local` 仅用于临时身份候选包，正式发布流程不使用它。

正式提交的跨平台验证、包审计、OIDC 上传、Marketplace 公开安装及安装后的实际运行均已完成。发布后最初的商店验证等待属于历史状态。远程环境兼容性仍未实测，没有创建付费资源。

实现与后续兼容验证可对照微软官方的 [Webview API](https://code.visualstudio.com/api/extension-guides/webview)、[Virtual Workspaces](https://code.visualstudio.com/api/extension-guides/virtual-workspaces)、[Workspace Trust](https://code.visualstudio.com/api/extension-guides/workspace-trust)、[Testing Extensions](https://code.visualstudio.com/api/working-with-extensions/testing-extension) 和 [Publishing Extensions](https://code.visualstudio.com/api/working-with-extensions/publishing-extension)。
