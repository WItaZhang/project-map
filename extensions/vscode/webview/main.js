import { createApp } from '../vendor/project-map/ui.js';
import { mountEnhancement } from '../vendor/project-map/enhance-ui.js';

const COPY = {
  en: { folder: 'Workspace folder', choose: 'Choose folder', refresh: 'Refresh', cancel: 'Cancel', export: 'Export', settings: 'Settings', language: 'Language', emptyTitle: 'Open a workspace to explore', empty: 'Choose a workspace folder to map its Skills, agents and tools.', loading: 'Reading your workspace…', loadingTitle: 'Building your project map', readyTitle: 'No map to show yet', ready: 'Choose Refresh to analyze this workspace.', automatic: 'Updates on file changes', manual: 'Manual refresh', local: 'Local analysis' },
  zh: { folder: '工作区目录', choose: '选择目录', refresh: '刷新', cancel: '取消', export: '导出', settings: '设置', language: '语言', emptyTitle: '打开工作区地图', empty: '选择工作区目录，查看其中的 Skill、Agent 和工具。', loading: '正在读取工作区…', loadingTitle: '正在生成项目地图', readyTitle: '还没有项目地图', ready: '点击刷新，解析当前工作区。', automatic: '文件修改后自动更新', manual: '手动刷新', local: '本地解析' },
};

function node(tag, className, text) {
  const result = document.createElement(tag);
  if (className) result.className = className;
  if (text !== undefined) result.textContent = text;
  return result;
}

export function mountWebview(root, vscode) {
  let disposed = false, generation = -1, rootId = '', selectedRootId = '', locale = 'en', roots = [], busy = false, hasSnapshot = false, autoRefresh = true, persistTimer;
  let saved;
  let currentProject = null, enhancement, enhancementSequence = 0;
  const enhancementRequests = new Map();
  try { saved = vscode.getState(); } catch { /* A first open has no state. */ }
  const viewsByRoot = new Map();
  if (saved?.version === 1 && typeof saved.rootId === 'string' && saved.view) viewsByRoot.set(saved.rootId, saved.view);
  if (saved?.view?.locale === 'zh' || saved?.view?.locale === 'en') locale = saved.view.locale;
  const shell = node('div', 'vscode-map-shell'), toolbar = node('header', 'host-toolbar');
  const brand = node('strong', 'host-brand', 'Project Map');
  const select = node('select', 'host-folder'); select.dataset.hostAction = 'selectRoot';
  const controls = new Map();
  const send = (type, data = {}) => { if (!disposed) vscode.postMessage({ v: 1, type, ...data }); };
  const command = (type, copy) => {
    const button = node('button', 'host-button'); button.type = 'button'; button.dataset.hostAction = type; button.dataset.copy = copy;
    button.addEventListener('click', () => send(type)); controls.set(type, button); return button;
  };
  const language = node('select', 'host-language'); language.dataset.hostAction = 'language';
  for (const [value, label] of [['en', 'EN'], ['zh', '中文']]) { const option = node('option', '', label); option.value = value; language.append(option); }
  toolbar.append(brand, select, command('refresh', 'refresh'), command('cancel', 'cancel'), command('export', 'export'), command('openSettings', 'settings'), language);
  const status = node('div', 'host-status'); status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
  const statusText = node('span', 'host-status-text'), refreshMode = node('span', 'host-refresh-mode'); status.append(statusText, refreshMode);
  const empty = node('section', 'host-empty'), emptyTitle = node('h1'), emptyCopy = node('p');
  const choose = command('chooseWorkspace', 'choose'); empty.append(emptyTitle, emptyCopy, choose);
  const appRoot = node('div', 'host-app'); shell.append(toolbar, status, empty, appRoot); root.replaceChildren(shell);

  const flush = () => {
    clearTimeout(persistTimer);
    if (disposed || !rootId || !hasSnapshot) return;
    const view = app.captureViewState();
    const next = { version: 1, rootId, view };
    try { vscode.setState(next); } catch { /* State failure must not interrupt exploration. */ }
    send('viewState', { rootId, state: view });
    viewsByRoot.set(rootId, view);
    saved = next;
  };
  const persist = () => { if (disposed) return; clearTimeout(persistTimer); persistTimer = setTimeout(flush, 250); };
  const app = createApp(appRoot, {
    onOpenSource: request => send('openSource', { generation, ...request }),
    onCopyLocation: request => send('copyLocation', { generation, ...request }),
    onExport: () => send('export'), onCancel: () => send('cancel'), onHome: () => send('chooseWorkspace'),
    onViewStateChange: view => { locale = view.locale; updateLabels(); persist(); },
  }, { embedded: true });
  app.setLocale(locale, false);
  app.setRetry(() => send('refresh'));

  function requestEnhancement(options) {
    if (!currentProject || !hasSnapshot || busy || options.consent !== true || options.signal?.aborted) return Promise.reject(new DOMException('The map is not ready.', 'AbortError'));
    if (typeof options.apiKey !== 'string' || !/^[\x21-\x7e]{8,512}$/.test(options.apiKey)) {
      return Promise.reject(Object.assign(new Error(locale === 'zh' ? 'OpenRouter API Key 缺失、无效或权限不足，请检查密钥及权限。' : 'OpenRouter API Key is missing, invalid, or lacks access. Check your key and permissions.'), { code: 'invalid_key' }));
    }
    const requestId = `enhance-${Date.now()}-${++enhancementSequence}`;
    return new Promise((resolve, reject) => {
      const finish = (error, result) => {
        const pending = enhancementRequests.get(requestId);
        if (!pending) return;
        enhancementRequests.delete(requestId); clearTimeout(pending.timer);
        options.signal?.removeEventListener('abort', abort);
        if (error) reject(error); else resolve(result);
      };
      const abort = () => { send('cancelEnhancement', { requestId }); finish(new DOMException('Analysis cancelled.', 'AbortError')); };
      const timer = setTimeout(() => { send('cancelEnhancement', { requestId }); finish(Object.assign(new Error(locale === 'zh' ? '请求已超时，未自动重试。准备好后可重新生成。' : 'The request timed out. No automatic retry was made. Generate again when ready.'), { code: 'timeout' })); }, 110000);
      enhancementRequests.set(requestId, { generation, rootId, finish, timer, abort });
      options.signal?.addEventListener('abort', abort, { once: true });
      send('enhance', { requestId, generation, rootId, apiKey: options.apiKey, model: options.model, consent: true, locale });
    });
  }
  enhancement = mountEnhancement({
    container: shell, toolbar, getProject: () => hasSnapshot && !busy ? currentProject : null, getLocale: () => locale,
    run: requestEnhancement, onSelect: id => app.restoreSelection(id),
    openExternal: target => send('enhancementLink', { target }),
  });

  function updateLabels() {
    enhancement?.setLocale();
    const copy = COPY[locale];
    for (const button of controls.values()) button.textContent = copy[button.dataset.copy];
    select.setAttribute('aria-label', copy.folder); select.title = copy.folder;
    language.setAttribute('aria-label', copy.language); language.value = locale;
    emptyTitle.textContent = !roots.length ? copy.emptyTitle : busy ? copy.loadingTitle : copy.readyTitle;
    emptyCopy.textContent = !roots.length ? copy.empty : busy ? copy.loading : copy.ready;
    choose.hidden = roots.length > 0;
    refreshMode.textContent = autoRefresh ? copy.automatic : copy.manual;
    if (!busy && !statusText.dataset.message) statusText.textContent = copy.local;
    controls.get('cancel').hidden = !busy;
    controls.get('refresh').disabled = busy || !roots.length;
    controls.get('export').disabled = !hasSnapshot;
    select.disabled = busy || !roots.length;
    empty.hidden = hasSnapshot;
    appRoot.hidden = !hasSnapshot;
  }
  function setStatus(message, active) {
    const wasBusy = busy;
    busy = active;
    if (wasBusy !== busy) enhancement?.projectChanged();
    statusText.textContent = message || COPY[locale].local;
    statusText.dataset.message = message || '';
    status.classList.toggle('is-busy', active);
    updateLabels();
  }
  select.addEventListener('change', () => { flush(); send('selectRoot', { rootId: select.value }); });
  language.addEventListener('change', () => { locale = language.value === 'zh' ? 'zh' : 'en'; app.setLocale(locale, false); updateLabels(); persist(); });

  const onMessage = event => {
    const message = event.data;
    if (disposed || !message || message.v !== 1 || typeof message.type !== 'string') return;
    if (message.type === 'roots') {
      roots = Array.isArray(message.roots) ? message.roots.filter(item => item && typeof item.id === 'string' && typeof item.label === 'string') : [];
      selectedRootId = roots.some(item => item.id === message.selectedRoot) ? message.selectedRoot : roots.some(item => item.id === rootId) ? rootId : roots[0]?.id || '';
      if (hasSnapshot && rootId !== selectedRootId) {
        // Flush the outgoing root before clearing its graph and source actions.
        flush(); hasSnapshot = false; rootId = ''; currentProject = null;
        enhancement.projectChanged();
        app.resetProject(); app.setRetry(() => send('refresh')); setStatus('', false);
      }
      select.replaceChildren();
      for (const item of roots) { const option = node('option', '', item.label); option.value = item.id; select.append(option); }
      select.value = selectedRootId;
      if (!saved?.view?.locale && !hasSnapshot) { locale = /^zh/i.test(message.locale || '') ? 'zh' : 'en'; app.setLocale(locale, false); }
      autoRefresh = message.autoRefresh !== false;
      updateLabels();
    } else if (message.type === 'snapshot') {
      if (!Number.isSafeInteger(message.generation) || message.generation < generation || !message.project || !Array.isArray(message.project.nodes) || !Array.isArray(message.project.edges) || typeof message.root?.id !== 'string') return;
      if (selectedRootId && message.root.id !== selectedRootId) return;
      const sameRoot = hasSnapshot && rootId === message.root.id;
      const initialView = viewsByRoot.get(message.root.id) || message.viewState;
      if (!sameRoot && hasSnapshot) flush();
      generation = message.generation; rootId = message.root.id; hasSnapshot = true; autoRefresh = message.autoRefresh !== false;
      currentProject = message.project;
      app.setProject(message.project, { preserveView: sameRoot });
      enhancement.projectChanged();
      if (!sameRoot && initialView) app.restoreViewState(initialView);
      select.value = rootId;
      setStatus('', false); app.setIdle(); persist();
    } else if (message.type === 'status') {
      const text = typeof message.message === 'string' ? message.message : '';
      const active = message.state === 'scanning' || message.state === 'parsing';
      setStatus(text, active);
      if (message.state === 'error') app.setError(text);
      else if (active && hasSnapshot) app.setBusy({ message: text, progress: message.progress });
      else app.setIdle();
    } else if (message.type === 'enhancementResult') {
      const pending = enhancementRequests.get(message.requestId);
      if (!pending) return;
      if (pending.generation !== message.generation || pending.rootId !== message.rootId || generation !== message.generation || rootId !== message.rootId) {
        pending.finish(new DOMException('The map changed.', 'AbortError')); return;
      }
      if (message.error) pending.finish(Object.assign(new Error(typeof message.error.message === 'string' ? message.error.message : 'Enhanced analysis failed.'), { code: message.error.code }));
      else pending.finish(null, message.result);
    } else if (message.type === 'notice' && typeof message.message === 'string') app.toast(message.message);
  };
  const ownerWindow = root.ownerDocument.defaultView || window;
  ownerWindow.addEventListener('message', onMessage);
  ownerWindow.addEventListener('pagehide', dispose);
  updateLabels(); send('ready');
  function dispose() {
      if (disposed) return;
      enhancement.dispose();
      for (const pending of [...enhancementRequests.values()]) pending.abort();
      flush(); disposed = true; clearTimeout(persistTimer);
      ownerWindow.removeEventListener('message', onMessage); ownerWindow.removeEventListener('pagehide', dispose);
      app.dispose(); shell.remove();
  }
  return { app, dispose };
}

if (typeof window !== 'undefined' && typeof window.acquireVsCodeApi === 'function' && document.querySelector('#app')) {
  mountWebview(document.querySelector('#app'), window.acquireVsCodeApi());
}
