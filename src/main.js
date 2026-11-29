import './style.css';
import { createApp } from './ui.js';
import { importFolder, LIMITS } from './importer.js';
import { getDemoFiles } from './demo.js';
import { inspectGitHub, importGitHub } from './github.js';
import { formatRoute, parseRoute, exportGraph } from './sharing.js';

let sequence = 0;
let worker = null;
let reader = null;
let currentSource = null;
let activeRoute = '';
let pendingRoute = null;

function writeRoute(hash, replace = false) {
  activeRoute = hash;
  if (location.hash === hash) return;
  history[replace ? 'replaceState' : 'pushState'](null, '', location.pathname + location.search + hash);
}

function stopTask() {
  sequence++;
  worker?.terminate();
  worker = null;
  reader?.abort();
  reader = null;
  return sequence;
}

function progress(message, id) {
  if (id !== sequence) return;
  const fraction = message.total ? Math.max(0, Math.min(1, message.done / message.total)) : undefined;
  ui.setBusy({ message: message.phase || '正在解析项目…', progress: fraction });
}

function analyze(payload, id, stats = {}, isDemo = false, source = null, selection = null) {
  if (id !== sequence) return;
  worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => {
    if (data.id !== sequence) return;
    if (data.type === 'progress') progress(data, id);
    else if (data.type === 'result') {
      worker?.terminate(); worker = null;
      if (!data.project.nodes.length) { ui.setError('没有识别到项目对象。请导入包含 Skill、MCP 配置、Python 或 JS/TS 源码的项目。'); return; }
      data.project.meta.stats = { ...data.project.meta.stats, ...stats };
      data.project.meta.isDemo = isDemo;
      data.project.meta.source = source;
      if (isDemo) data.project.meta.name = 'Career Agent';
      currentSource = source;
      ui.setProject(data.project);
      if (source) {
        const exists = selection && data.project.nodes.some(node => node.id === selection);
        if (exists) ui.restoreSelection(selection);
        else if (selection) ui.toast('此对象不在当前地图中，已打开项目概览。');
        writeRoute(formatRoute(source, exists ? selection : ''), !!pendingRoute);
      } else writeRoute('', true);
      pendingRoute = null;
    } else if (data.type === 'error') {
      worker?.terminate(); worker = null;
      ui.setError(data.message);
    }
  };
  worker.onerror = () => {
    if (id !== sequence) return;
    worker?.terminate(); worker = null;
    ui.setError('分析线程未能完成。请重试，或选择较小的项目部分。');
  };
  worker.postMessage({ id, ...payload }, payload.buffer ? [payload.buffer] : []);
}

async function connectGitHub(repository, selection = null) {
  const id = stopTask();
  reader = new AbortController();
  ui.setBusy({ message: '正在连接 GitHub…' });
  try {
    const imported = await importGitHub(repository, {
      signal: reader.signal,
      onProgress: value => progress(value, id),
      allowPartial: true,
    });
    if (id !== sequence) return;
    analyze({ mode: 'files', files: imported.files, name: imported.name }, id, imported.stats, false, imported.source, selection);
  } catch (error) {
    if (id === sequence && error.name !== 'AbortError') ui.setError(error.message);
  }
}

const ui = createApp(document.querySelector('#app'), {
  onHome() { stopTask(); currentSource = null; pendingRoute = null; ui.resetProject(); writeRoute(''); },
  onGitHubInspect(url, options) { return inspectGitHub(url, options); },
  onGitHubConnect: connectGitHub,
  onGitHubRefresh() {
    if (currentSource?.type === 'github') {
      const { commit, ...repository } = currentSource;
      return connectGitHub(repository, parseRoute(location.hash)?.node);
    }
  },
  onSelectionChange(node) { if (currentSource) writeRoute(formatRoute(currentSource, node)); },
  async onShare({ source, node }) {
    const hash = formatRoute(source, node);
    if (!hash) return;
    const url = new URL(location.href); url.hash = hash;
    try { await navigator.clipboard.writeText(url.href); ui.toast('地图链接已复制 · 固定到此提交'); }
    catch { writeRoute(hash); ui.toast('请复制地址栏中的地图链接'); }
  },
  onExport(project) {
    const blob = new Blob([JSON.stringify(exportGraph(project), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url; link.download = `${project.meta.name.replace(/[^\w.-]/g, '-').slice(0, 80) || 'project'}-map.json`;
    link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    ui.toast('已导出对象、关系和证据');
  },
  async onFeatured(slug) {
    const id = stopTask(); reader = new AbortController();
    ui.setBusy({ message: '正在连接 GitHub…' });
    try {
      const info = await inspectGitHub(slug, { signal: reader.signal });
      if (id !== sequence) return;
      await connectGitHub({ owner: info.owner, repo: info.repo, branch: info.defaultBranch });
    } catch (error) { if (id === sequence && error.name !== 'AbortError') ui.setError(error.message); }
  },
  async onZip(file) {
    const id = stopTask();
    ui.setBusy({ message: '正在读取 ZIP…' });
    try {
      if (!file || file.size > LIMITS.archiveBytes) throw new Error('请选择小于 50 MB 的项目 ZIP。');
      const buffer = await file.arrayBuffer();
      if (id !== sequence) return;
      analyze({ mode: 'zip', buffer, name: file.name.replace(/\.zip$/i, '') }, id);
    } catch (error) { if (id === sequence) ui.setError(error.message); }
  },
  async onFolder(files) {
    const id = stopTask();
    reader = new AbortController();
    ui.setBusy({ message: '正在读取文件夹…' });
    try {
      const imported = await importFolder(files, { onProgress: value => progress(value, id), signal: reader.signal, allowPartial: true });
      if (id !== sequence) return;
      analyze({ mode: 'files', files: imported.files, name: imported.rootName || 'My Project' }, id, imported.stats);
    } catch (error) { if (id === sequence && error.name !== 'AbortError') ui.setError(error.message); }
  },
  onDemo() {
    const id = stopTask();
    ui.setBusy({ message: '正在打开合成示例…' });
    analyze({ mode: 'files', files: getDemoFiles(ui.getLocale()), name: 'Career Agent' }, id, {}, true);
  },
  onCancel() {
    stopTask(); pendingRoute = null; ui.setIdle();
    writeRoute(currentSource ? formatRoute(currentSource, ui.getSelection()) : '', true);
  },
});

async function restoreRoute() {
  const hash = location.hash;
  if (hash === activeRoute) return;
  activeRoute = hash;
  const route = parseRoute(hash);
  if (!route) {
    stopTask(); pendingRoute = null; ui.setIdle();
    if (hash.startsWith('#github/')) ui.setError('地图链接无效，请检查仓库地址与提交。');
    else if (!hash) { currentSource = null; ui.resetProject(); }
    return;
  }
  if (currentSource && currentSource.owner === route.owner && currentSource.repo === route.repo && currentSource.commit === route.commit) {
    stopTask(); pendingRoute = null; ui.setIdle();
    ui.restoreSelection(route.node); return;
  }
  pendingRoute = hash;
  ui.setRetry(() => { activeRoute = ''; return restoreRoute(); });
  if (route.branch) return connectGitHub(route, route.node);
  const id = stopTask(); reader = new AbortController();
  ui.setBusy({ message: '正在连接 GitHub…' });
  try {
    const info = await inspectGitHub(`${route.owner}/${route.repo}`, { signal: reader.signal });
    if (id !== sequence) return;
    await connectGitHub({ ...route, branch: info.defaultBranch }, route.node);
  } catch (error) { if (id === sequence && error.name !== 'AbortError') ui.setError(error.message); }
}
window.addEventListener('popstate', restoreRoute);
window.addEventListener('hashchange', restoreRoute);
void restoreRoute();
