# Project Map：VS Code 扩展实现与上架状态

更新日期：2026-11-28。扩展已整合到现有仓库的 `extensions/vscode`，并可独立构建。原生界面的验收和隔离配置中的 VSIX 安装已通过。目前尚未发布到 Marketplace；发布前仍需完成跨平台 CI、确认发布者并审计使用最终身份生成的安装包。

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
- 在 **macOS arm64** 的真实 **VS Code 1.147.0** 和最低版本 **1.105.0** 中，Extension Host 集成验证均通过，涵盖激活、真实工作区扫描与解析、源码导航、路径注入拒绝、文件创建/保存/重命名/删除、过期结果拒绝、目录切换、面板重开及不执行项目代码。
- 真实 Webview 已呈现地图，并通过点击在原生编辑器打开 `src/server.py` 的 **第 5 行**。1920 像素浅色/深色与 500 像素深色布局均通过；左右面板实际从 **255 / 365** 拖动到 **345 / 445** 像素，零页面溢出、零运行错误。[原生编辑器验证数据](benchmarks/2026-11-28-vscode-rendered.json)。这些证据限于所列主题和宽度。
- VSIX 候选包已在独立的临时 VS Code 配置中成功安装为 `project-map-local.project-map@0.1.0`。集成仓库在 `extensions/vscode/artifacts/` 重新生成候选包并检查实际包内容；正式发布前还需使用确定的 publisher 重新打包及校验。

本机集成日志位于 `/tmp/project-map-integration-current.log` 和 `/tmp/project-map-integration-minimum.log`；这些是本次工作区的临时证据，不是已上传的公共 CI 记录。集成运行器使用固定测试 publisher 身份加载实际构建产物；正式包的 publisher 和内容由独立发布校验检查。

网页侧另一个已定位并修复的缺陷是：宽度达到 1600 像素时，CSS 固定的 255 / 365 像素网格列覆盖了拖拽变量，因此手柄能选中但面板不变。最终线上版本已在 **1599、1600、1920、2056 像素**通过真实鼠标拖拽、重载恢复、折叠/展开和双击复位。[宽屏验证数据](benchmarks/2026-11-28-wide-panels.json)与[完整网页质量报告](quality-report.md)记录了范围及限制。

## 上架前仍需完成的事项

| 发布项 | 剩余工作与边界 |
| --- | --- |
| 正式发布包 | 本地界面验收、候选包安装已完成。确定 publisher 后，用正式身份重新生成并审计 VSIX，核对商店介绍与实际截图。 |
| 跨平台验收 | CI 已配置 Windows、Linux、macOS 和最低 VS Code 版本，但远端矩阵尚未运行；目前实际通过的是本机 macOS arm64。发布流程必须等待该矩阵通过。 |
| 远程与浏览器 | Remote SSH、WSL 和虚拟文件系统尚未实测；URI 设计提供适配基础，不能当作兼容性结论。vscode.dev 尚未验证，也不是首版发布目标。 |
| Marketplace 身份 | 本机 `vsce ls-publishers` 没有返回已配置的 publisher。需要用户确认已有或创建新的发布者，替换 `project-map-local` 临时身份；不能据此断定用户没有 Microsoft 账号。 |
| 发布授权 | 配置 Marketplace Trusted Publishing，并将 GitHub `marketplace` 环境限制为 `main` 分支；维护者可选配置审核人。工作流只允许手动从 `main` 发布，检查身份和实际 VSIX 后上传同一个包；尚未配置或执行账号授权，也未提交商店。 |

本地候选包可通过 VS Code 的 **Extensions: Install from VSIX…** 安装。构建和完整开发说明见 [扩展 README](../extensions/vscode/README.md) 与 [贡献指南](../extensions/vscode/CONTRIBUTING.md)，以下命令在 `extensions/vscode` 内运行。`npm run release:check -- --local artifacts/project-map-0.1.0.vsix` 只用于本地候选包内容审计；正式发布校验不会跳过 publisher 门槛，发布工作流不使用 `--local`。

剩余工程风险集中在尚未执行的跨平台验证、未经验证的远程环境和正式发布包一致性。账号、发布者归属及 Marketplace 授权属于需要用户参与的外部步骤；没有创建付费资源，也没有提交 Marketplace。

实现与后续兼容验证可对照微软官方的 [Webview API](https://code.visualstudio.com/api/extension-guides/webview)、[Virtual Workspaces](https://code.visualstudio.com/api/extension-guides/virtual-workspaces)、[Workspace Trust](https://code.visualstudio.com/api/extension-guides/workspace-trust)、[Testing Extensions](https://code.visualstudio.com/api/working-with-extensions/testing-extension) 和 [Publishing Extensions](https://code.visualstudio.com/api/working-with-extensions/publishing-extension)。
