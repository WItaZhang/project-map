import { buildEnhancementInput, DEFAULT_MODEL, MODELS } from './enhance.js';

const LINKS = { keys: 'https://openrouter.ai/settings/keys', credits: 'https://openrouter.ai/settings/credits', models: 'https://openrouter.ai/models' };
const COPY = {
  en: {
    enhanced: 'Enhanced', title: 'Explore business modules', intro: 'Use a model to suggest groups of related scripts, tools and other project objects.', close: 'Close enhanced view', key: 'OpenRouter API key', keyHint: 'Kept only in this window’s memory. Clear it when you finish.', clear: 'Clear key', model: 'Model', keys: 'Get an API key', credits: 'Add credits', models: 'Model pricing', privacy: 'Only the previewed project file paths, object names, descriptions, types and declared relationships are sent to OpenRouter and the selected model provider. Source file contents are excluded.', billing: 'Requests use your OpenRouter account and may incur charges. Check the model’s pricing before generating.', consent: 'I agree to send the previewed project metadata and use my OpenRouter account for this request.', preview: 'Data to send', generate: 'Generate business modules', cancel: 'Cancel request', running: 'Generating business modules…', cancelled: 'Request cancelled. No automatic retry will be made.', failed: 'The request could not be completed. Check the error and try again explicitly.', prepareFailed: 'Project metadata could not be prepared.', results: 'Business modules', inference: 'AI inference', review: 'Review these suggestions against your source. The original project map stays unchanged.', unassigned: 'Objects not grouped', noModules: 'No business modules were suggested for this input.', metadata: (n, e) => `${n} objects · ${e} relationships`, partial: (n, totalN, e, totalE) => `Limited input: ${n} of ${totalN} objects and ${e} of ${totalE} relationships. Only the preview below will be sent.`, tokens: n => `${n.toLocaleString('en')} tokens reported`, cost: value => `Reported cost: $${value}`, usedModel: 'Model used', emptyGroup: 'Unnamed module',
  },
  zh: {
    enhanced: '加强版', title: '探索业务模块', intro: '通过模型建议，将相关脚本、工具和其他项目对象归为业务模块。', close: '关闭加强版面板', key: 'OpenRouter API Key', keyHint: '仅保留在本窗口内存中，使用后可手动清除。', clear: '清除 Key', model: '模型', keys: '获取 API Key', credits: '充值', models: '模型价格', privacy: '仅将预览中的项目文件路径、对象名称、描述、类型和声明关系发送给 OpenRouter 及所选模型提供方，不发送源码正文。', billing: '请求使用你的 OpenRouter 账户，可能产生费用。生成前请查看模型价格。', consent: '我同意发送预览中的项目元数据，并使用我的 OpenRouter 账户执行本次请求。', preview: '将发送的数据', generate: '生成业务模块', cancel: '取消请求', running: '正在生成业务模块…', cancelled: '请求已取消，不会自动重试。', failed: '请求未能完成，请查看错误后手动重试。', prepareFailed: '无法准备项目元数据。', results: '业务模块', inference: 'AI 推断', review: '请结合源码核对这些建议。原始项目地图保持不变。', unassigned: '未归组对象', noModules: '本次输入未生成业务模块建议。', metadata: (n, e) => `${n} 个对象 · ${e} 条关系`, partial: (n, totalN, e, totalE) => `输入已截断：${n} / ${totalN} 个对象、${e} / ${totalE} 条关系。仅发送下方预览内容。`, tokens: n => `已报告 ${n.toLocaleString('zh-CN')} tokens`, cost: value => `已报告费用：$${value}`, usedModel: '使用模型', emptyGroup: '未命名模块',
  },
};
let instance = 0;

export function mountEnhancement({ container, toolbar, getProject, getLocale, run, onSelect, openExternal }) {
  const doc = container.ownerDocument, win = doc.defaultView;
  const prefix = `project-enhancement-${++instance}`;
  let disposed = false, opened = false, busy = false, apiKey = '', currentProject = getProject(), prepared = null, result = null, request, generation = 0, statusKind = '', failure = '';
  const removers = [];
  const locale = () => /^zh/i.test(getLocale?.() || '') ? 'zh' : 'en';
  const copy = () => COPY[locale()];
  const el = (tag, className = '', text) => { const item = doc.createElement(tag); if (className) item.className = className; if (text !== undefined) item.textContent = text; return item; };
  const listen = (target, type, handler, options) => { target.addEventListener(type, handler, options); removers.push(() => target.removeEventListener(type, handler, options)); };
  const button = (action, className = '') => { const item = el('button', `enhance-button ${className}`); item.type = 'button'; item.dataset.enhanceAction = action; return item; };
  const hasProject = () => currentProject && Array.isArray(currentProject.nodes) && currentProject.nodes.length > 0;

  const trigger = button('open', 'enhance-trigger'); trigger.setAttribute('aria-haspopup', 'dialog'); trigger.setAttribute('aria-controls', `${prefix}-dialog`); trigger.setAttribute('aria-expanded', 'false'); toolbar.append(trigger);
  const overlay = el('div', 'enhance-overlay'); overlay.hidden = true;
  const dialog = el('section', 'enhance-dialog'); dialog.id = `${prefix}-dialog`; dialog.tabIndex = -1; dialog.setAttribute('role', 'dialog'); dialog.setAttribute('aria-modal', 'true'); dialog.setAttribute('aria-labelledby', `${prefix}-title`);
  const header = el('header', 'enhance-header'), heading = el('h2'), closeButton = button('close', 'enhance-close'); heading.id = `${prefix}-title`; closeButton.textContent = '×'; header.append(heading, closeButton);
  const body = el('div', 'enhance-body'), intro = el('p', 'enhance-intro');
  const config = el('div', 'enhance-config'), keyField = el('div', 'enhance-field'), keyLabel = el('label'), keyRow = el('div', 'enhance-key-row');
  const keyInput = el('input'); keyInput.id = `${prefix}-key`; keyInput.type = 'password'; keyInput.autocomplete = 'off'; keyInput.spellcheck = false; keyInput.setAttribute('autocapitalize', 'none'); keyInput.setAttribute('aria-describedby', `${prefix}-key-hint`); keyLabel.htmlFor = keyInput.id;
  const clearButton = button('clear-key'), keyHint = el('p', 'enhance-hint'); keyHint.id = `${prefix}-key-hint`; keyRow.append(keyInput, clearButton); keyField.append(keyLabel, keyRow, keyHint);
  const modelField = el('div', 'enhance-field'), modelLabel = el('label'), modelSelect = el('select'); modelSelect.id = `${prefix}-model`; modelLabel.htmlFor = modelSelect.id;
  for (const model of MODELS) { const option = el('option', '', model.label); option.value = model.id; modelSelect.append(option); }
  modelSelect.value = DEFAULT_MODEL; modelField.append(modelLabel, modelSelect); config.append(keyField, modelField);
  const links = el('nav', 'enhance-links'), linkItems = new Map();
  for (const [target, url] of Object.entries(LINKS)) {
    const link = el(openExternal ? 'button' : 'a', 'enhance-link'); link.dataset.enhanceLink = target;
    if (openExternal) { link.type = 'button'; listen(link, 'click', () => openExternal(target)); }
    else { link.href = url; link.target = '_blank'; link.rel = 'noopener noreferrer'; }
    links.append(link); linkItems.set(target, link);
  }
  const privacy = el('p', 'enhance-privacy'), billing = el('p', 'enhance-hint');
  const preview = el('details', 'enhance-preview'), previewTitle = el('summary'), previewStats = el('p', 'enhance-hint'), previewJSON = el('pre'); previewJSON.dataset.enhancePreview = ''; previewJSON.tabIndex = 0; preview.append(previewTitle, previewStats, previewJSON);
  const consentLabel = el('label', 'enhance-consent'), consentInput = el('input'), consentText = el('span'); consentInput.type = 'checkbox'; consentInput.id = `${prefix}-consent`; consentLabel.htmlFor = consentInput.id; consentLabel.append(consentInput, consentText);
  const status = el('p', 'enhance-status'); status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite'); status.hidden = true;
  const results = el('section', 'enhance-results'); results.dataset.enhanceResults = ''; results.hidden = true; results.tabIndex = -1; results.setAttribute('aria-labelledby', `${prefix}-results-title`);
  body.append(intro, config, links, privacy, billing, preview, consentLabel, status, results);
  const footer = el('footer', 'enhance-footer'), cancelButton = button('cancel'), generateButton = button('generate', 'enhance-primary'); cancelButton.hidden = true; footer.append(cancelButton, generateButton);
  dialog.append(header, body, footer); overlay.append(dialog); container.append(overlay);

  function updateControls() {
    trigger.disabled = disposed || !hasProject();
    clearButton.disabled = !apiKey;
    keyInput.readOnly = busy; modelSelect.disabled = busy; consentInput.disabled = busy;
    generateButton.disabled = busy || !hasProject() || !prepared || !apiKey.trim() || !consentInput.checked;
    cancelButton.hidden = !busy;
    dialog.setAttribute('aria-busy', String(busy));
    status.hidden = !statusKind;
    status.classList.toggle('enhance-error', statusKind === 'error');
    status.textContent = statusKind === 'busy' ? copy().running : statusKind === 'cancelled' ? copy().cancelled : statusKind === 'error' ? failure || copy().failed : '';
  }
  function updatePreviewText() {
    const stats = prepared?.stats;
    previewStats.textContent = !stats ? '' : stats.truncated ? copy().partial(stats.includedNodes, stats.totalNodes, stats.includedEdges, stats.totalEdges) : copy().metadata(stats.includedNodes, stats.includedEdges);
    previewStats.classList.toggle('enhance-truncated', stats?.truncated === true);
  }
  function prepare() {
    prepared = null; previewJSON.textContent = '';
    if (hasProject()) try {
      prepared = buildEnhancementInput(currentProject);
      previewJSON.textContent = JSON.stringify({ nodes: prepared.nodes, edges: prepared.edges }, null, 2);
    } catch { statusKind = 'error'; failure = copy().prepareFailed; }
    updatePreviewText(); updateControls();
  }
  function abort(kind = '') {
    generation++; request?.abort(); request = undefined; busy = false; statusKind = kind; failure = ''; updateControls();
  }
  function close() {
    if (!opened) return;
    abort(); opened = false; overlay.hidden = true; trigger.setAttribute('aria-expanded', 'false'); trigger.focus();
  }
  function open() {
    if (disposed) return;
    if (getProject() !== currentProject) projectChanged();
    if (!hasProject()) return;
    opened = true; overlay.hidden = false; trigger.setAttribute('aria-expanded', 'true');
    prepare(); setLocale();
    if (result) revealResults(); else keyInput.focus();
  }
  function projectChanged() {
    if (disposed) return;
    abort(); currentProject = getProject(); result = null; prepared = null; consentInput.checked = false; results.replaceChildren(); results.hidden = true;
    if (opened && !hasProject()) close();
    else if (opened) prepare();
    updateControls();
  }
  const safeText = (value, limit = 5000) => typeof value === 'string' ? value.slice(0, limit) : '';
  function revealResults() {
    results.focus({ preventScroll: true });
    results.scrollIntoView?.({ block: 'start' });
  }
  function members(list, ids, nodes, snapshot) {
    for (const id of [...new Set(Array.isArray(ids) ? ids : [])]) {
      const node = nodes.get(id); if (!node) continue;
      const row = el('li'), member = button('member', 'enhance-member'); member.dataset.memberId = id;
      member.append(el('strong', '', node.name || node.id));
      const path = node.source?.path || node.sources?.[0]?.path;
      if (path) member.append(el('small', '', path));
      member.addEventListener('click', () => {
        if (disposed) return;
        if (getProject() !== snapshot) { projectChanged(); return; }
        close(); onSelect(id);
      });
      row.append(member); list.append(row);
    }
  }
  function renderResults() {
    results.replaceChildren(); results.hidden = !result;
    if (!result || !hasProject()) return;
    const nodes = new Map(currentProject.nodes.map(node => [node.id, node])), snapshot = currentProject;
    const title = el('h3', '', copy().results); title.id = `${prefix}-results-title`;
    results.append(title, el('p', 'enhance-hint', copy().review));
    const cards = el('div', 'enhance-modules');
    for (const module of Array.isArray(result.modules) ? result.modules : []) {
      const list = el('ul', 'enhance-members'); members(list, module.memberIds, nodes, snapshot); if (!list.childElementCount) continue;
      const card = el('article', 'enhance-module'), head = el('div', 'enhance-module-header');
      head.append(el('h4', '', safeText(module.name, 500) || copy().emptyGroup), el('span', 'enhance-inference', copy().inference));
      card.append(head, el('p', 'enhance-description', safeText(module.description)), list); cards.append(card);
    }
    if (!cards.childElementCount) results.append(el('p', 'enhance-hint', copy().noModules));
    results.append(cards);
    const unassigned = el('ul', 'enhance-members'); members(unassigned, result.unassignedIds, nodes, snapshot);
    if (unassigned.childElementCount) results.append(el('h4', 'enhance-unassigned-title', copy().unassigned), unassigned);
    const model = MODELS.find(model => model.id === result.model)?.label || safeText(result.model, 200);
    const usage = [model ? `${copy().usedModel}: ${model}` : ''];
    const validTokens = value => Number.isSafeInteger(value) && value >= 0;
    const { promptTokens, completionTokens } = result.usage || {};
    const tokens = validTokens(promptTokens) && validTokens(completionTokens) ? promptTokens + completionTokens : result.usage?.total_tokens ?? result.usage?.totalTokens;
    if (validTokens(tokens)) usage.push(copy().tokens(tokens));
    const cost = result.usage?.cost;
    if (Number.isFinite(cost) && cost >= 0) usage.push(copy().cost(cost.toFixed(6)));
    results.append(el('p', 'enhance-hint enhance-usage', usage.filter(Boolean).join(' · ')));
  }
  async function generate() {
    if (disposed || busy) return;
    if (getProject() !== currentProject) { projectChanged(); return; }
    if (!apiKey.trim() || !consentInput.checked || !prepared || !hasProject()) return;
    const snapshot = currentProject, token = ++generation, controller = new AbortController(); request = controller;
    const submittedKey = apiKey.trim(); consentInput.checked = false; busy = true; statusKind = 'busy'; failure = ''; updateControls();
    try {
      const output = await run({ apiKey: submittedKey, model: modelSelect.value, signal: controller.signal, consent: true, locale: locale() });
      if (disposed || token !== generation || controller.signal.aborted) return;
      if (getProject() !== snapshot) { projectChanged(); return; }
      result = output; statusKind = ''; renderResults();
      if (result) revealResults();
    } catch (error) {
      if (disposed || token !== generation || controller.signal.aborted) return;
      if (getProject() !== snapshot) { projectChanged(); return; }
      statusKind = 'error'; failure = safeText(error?.message).split(submittedKey).join('[redacted]') || copy().failed;
    } finally {
      if (!disposed && token === generation) { busy = false; request = undefined; updateControls(); }
    }
  }
  function setLocale() {
    if (disposed) return;
    const text = copy(); trigger.textContent = text.enhanced; heading.textContent = text.title; intro.textContent = text.intro;
    closeButton.setAttribute('aria-label', text.close); keyLabel.textContent = text.key; keyHint.textContent = text.keyHint; clearButton.textContent = text.clear; modelLabel.textContent = text.model;
    for (const [target, link] of linkItems) link.textContent = text[target];
    privacy.textContent = text.privacy; billing.textContent = text.billing; previewTitle.textContent = text.preview; consentText.textContent = text.consent; generateButton.textContent = text.generate; cancelButton.textContent = text.cancel;
    updatePreviewText(); renderResults(); updateControls();
  }
  function focusable() {
    return [...dialog.querySelectorAll('button, a[href], input, select, summary, [tabindex="0"]')].filter(item => {
      if (item.disabled || item.closest('[hidden]')) return false;
      const details = item.closest('details:not([open])');
      return !details || item.tagName === 'SUMMARY';
    });
  }
  listen(trigger, 'click', open); listen(closeButton, 'click', close); listen(overlay, 'click', event => { if (event.target === overlay) close(); });
  listen(keyInput, 'input', () => { apiKey = keyInput.value; updateControls(); });
  listen(clearButton, 'click', () => { abort(); apiKey = ''; keyInput.value = ''; consentInput.checked = false; updateControls(); keyInput.focus(); });
  listen(modelSelect, 'change', () => { consentInput.checked = false; updateControls(); });
  listen(consentInput, 'change', updateControls); listen(generateButton, 'click', generate); listen(cancelButton, 'click', () => abort('cancelled'));
  listen(win, 'keydown', event => {
    if (!opened || disposed) return;
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); return; }
    if (event.key !== 'Tab') return;
    const items = focusable(), first = items[0] || dialog, last = items.at(-1) || dialog;
    if (!dialog.contains(doc.activeElement) || (event.shiftKey ? doc.activeElement === first : doc.activeElement === last)) {
      event.preventDefault(); event.stopPropagation(); (event.shiftKey ? last : first).focus();
    }
  }, true);
  listen(doc, 'focusin', event => { if (opened && !disposed && !dialog.contains(event.target)) (focusable()[0] || dialog).focus(); }, true);
  setLocale();
  return {
    projectChanged, setLocale,
    dispose() {
      if (disposed) return;
      abort(); disposed = true; opened = false; apiKey = ''; keyInput.value = ''; result = null; prepared = null; currentProject = null;
      removers.forEach(remove => remove()); overlay.remove(); trigger.remove();
    },
  };
}
