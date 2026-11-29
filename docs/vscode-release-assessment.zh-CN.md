# Project Map：VS Code 扩展实现与上架状态

更新日期：2026-11-28。扩展已整合到现有仓库的 `extensions/vscode`，并可独立构建。原生界面、隔离配置中的 VSIX 安装及跨平台 CI 均已通过。Publisher **WitaZhang（`witazhang`）** 已创建，Owner 角色已在 Marketplace 确认；扩展正式身份为 `witazhang.project-map`。Trusted Publishing 策略已启用，目前尚未发布到 Marketplace，首次发布流程仍待完成。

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

本机集成日志位于 `/tmp/project-map-integration-current.log` 和 `/tmp/project-map-integration-minimum.log`；这些是本次工作区的临时证据，不是已上传的公共 CI 记录。集成运行器使用固定测试 publisher 身份加载实际构建产物；正式包的 publisher 和内容由独立发布校验检查。

网页侧另一个已定位并修复的缺陷是：宽度达到 1600 像素时，CSS 固定的 255 / 365 像素网格列覆盖了拖拽变量，因此手柄能选中但面板不变。最终线上版本已在 **1599、1600、1920、2056 像素**通过真实鼠标拖拽、重载恢复、折叠/展开和双击复位。[宽屏验证数据](benchmarks/2026-11-28-wide-panels.json)与[完整网页质量报告](quality-report.md)记录了范围及限制。

## 上架前仍需完成的事项

| 发布项 | 剩余工作与边界 |
| --- | --- |
| 正式发布包 | 已使用 `witazhang` 身份生成 0.1.0 预发布 VSIX，通过发布校验、包内容与链接审计，并在隔离配置中成功安装。发布工作流仍会检查实际上传的同一个包。 |
| 发布时的回归门槛 | 当前提交的 Windows、macOS、Ubuntu stable 及 Ubuntu 1.105.0 矩阵已全部通过。正式发布工作流仍会对待发布提交重新执行完整矩阵，并等待通过后发布。 |
| 远程与浏览器 | Remote SSH、WSL 和虚拟文件系统尚未实测；URI 设计提供适配基础，不能当作兼容性结论。vscode.dev 尚未验证，也不是首版发布目标。 |
| Marketplace 身份 | `witazhang` 已注册成功，Owner 角色已确认；manifest 已使用 `witazhang.project-map`。集成测试保留固定夹具身份，正式包身份由独立发布校验检查。 |
| 发布授权 | GitHub `marketplace` 环境已创建，部署仅允许 `main`，没有要求额外审核人。Marketplace Trusted Publishing 策略已启用，绑定 `WItaZhang/project-map`、`vscode-publish.yml` 与 `marketplace` 环境，尚未首次使用。工作流只允许手动从 `main` 发布，检查身份和实际 VSIX 后上传同一个包；未提交商店。 |

本地候选包可通过 VS Code 的 **Extensions: Install from VSIX…** 安装。构建和完整开发说明见 [扩展 README](../extensions/vscode/README.md) 与 [贡献指南](../extensions/vscode/CONTRIBUTING.md)，以下命令在 `extensions/vscode` 内运行。`RELEASE_PUBLISHER=witazhang npm run release:check -- artifacts/project-map-0.1.0.vsix` 检查实际发布身份及包内容。`--local` 仅用于临时身份候选包，正式发布流程不使用它。

已记录提交的跨平台验证已完成，剩余工程风险集中在未经验证的远程环境和正式发布包一致性。Publisher 注册已完成，Marketplace Trusted Publishing 已配置，首次发布仍需完成；没有创建付费资源，也没有提交 Marketplace。

实现与后续兼容验证可对照微软官方的 [Webview API](https://code.visualstudio.com/api/extension-guides/webview)、[Virtual Workspaces](https://code.visualstudio.com/api/extension-guides/virtual-workspaces)、[Workspace Trust](https://code.visualstudio.com/api/extension-guides/workspace-trust)、[Testing Extensions](https://code.visualstudio.com/api/working-with-extensions/testing-extension) 和 [Publishing Extensions](https://code.visualstudio.com/api/working-with-extensions/publishing-extension)。
