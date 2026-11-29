const STORAGE_KEY = 'project-map-panel-widths';
const LIMITS = { sidebar: [200, 480], inspector: [260, 600] };

export function setupPanelResizing(shell, onChange) {
  const ownerWindow = shell.ownerDocument.defaultView || window;
  const workspace = shell.querySelector('.workspace');
  let preferred = {}, drag = null, disposed = false;
  const listeners = [];
  const listen = (target, type, callback) => { target.addEventListener(type, callback); listeners.push(() => target.removeEventListener(type, callback)); };
  try {
    const saved = JSON.parse(ownerWindow.localStorage.getItem(STORAGE_KEY));
    for (const side of Object.keys(LIMITS)) {
      if (Number.isFinite(saved?.[side])) preferred[side] = saved[side];
    }
  } catch { /* Storage is optional. */ }
  const handles = {};
  const width = () => workspace.clientWidth || ownerWindow.innerWidth;
  const defaults = () => width() >= 1600 ? { sidebar: 255, inspector: 365 } :
    width() > 1180 ? { sidebar: 238, inspector: 330 } : { sidebar: 212, inspector: 292 };
  const dockedInspector = () => width() > 1000 && !shell.classList.contains('inspector-collapsed');
  let sizes = defaults();
  const maxFor = side => Math.min(LIMITS[side][1], Math.max(LIMITS[side][0], width() - 320 -
    (side === 'sidebar' ? dockedInspector() ? sizes.inspector : 0 : sizes.sidebar)));
  function update() {
    if (disposed) return;
    const base = defaults();
    sizes.inspector = Math.max(260, Math.min(preferred.inspector ?? base.inspector, 600, width() - 520));
    sizes.sidebar = Math.max(200, Math.min(preferred.sidebar ?? base.sidebar, maxFor('sidebar')));
    for (const side of Object.keys(handles)) {
      shell.style.setProperty(`--${side}-width`, `${sizes[side]}px`);
      handles[side].setAttribute('aria-valuenow', String(Math.round(sizes[side])));
      handles[side].setAttribute('aria-valuemax', String(Math.round(maxFor(side))));
    }
  }
  function save() {
    try { ownerWindow.localStorage.setItem(STORAGE_KEY, JSON.stringify(preferred)); } catch { /* Storage is optional. */ }
    onChange?.();
  }
  function setWidth(side, value) {
    preferred[side] = Math.round(Math.max(LIMITS[side][0], Math.min(maxFor(side), value)));
    update();
  }
  function finish(cancel = false) {
    if (!drag) return;
    const current = drag;
    drag = null;
    if (cancel) { preferred = current.previous; update(); }
    shell.classList.remove('resizing-panels');
    handles[current.side].classList.remove('dragging');
    if (handles[current.side].hasPointerCapture?.(current.id)) handles[current.side].releasePointerCapture(current.id);
    save();
  }
  for (const side of Object.keys(LIMITS)) {
    const panel = shell.querySelector(`.${side}`);
    panel.id = `project-${side}`;
    const handle = document.createElement('div');
    handle.className = `panel-resize panel-resize-${side}`;
    for (const [key, value] of Object.entries({
      role: 'separator', tabindex: '0', 'aria-orientation': 'vertical',
      'aria-controls': panel.id, 'aria-valuemin': LIMITS[side][0],
      'aria-label': side === 'sidebar' ? '调整对象浏览器宽度' : '调整检查器宽度',
      title: '拖动调整宽度；双击还原；方向键微调',
    })) handle.setAttribute(key, value);
    handles[side] = handle;
    panel.append(handle);
    const direction = side === 'sidebar' ? 1 : -1;
    listen(handle, 'pointerdown', event => {
      if (event.button !== 0 || drag) return;
      event.preventDefault();
      handle.focus({ preventScroll: true });
      drag = { side, id: event.pointerId, x: event.clientX, start: sizes[side], previous: { ...preferred } };
      handle.setPointerCapture(event.pointerId);
      handle.classList.add('dragging');
      shell.classList.add('resizing-panels');
    });
    listen(handle, 'pointermove', event => {
      if (drag?.side === side && drag.id === event.pointerId) setWidth(side, drag.start + direction * (event.clientX - drag.x));
    });
    listen(handle, 'pointerup', () => finish());
    listen(handle, 'pointercancel', () => finish(true));
    listen(handle, 'lostpointercapture', () => finish());
    const reset = () => { delete preferred[side]; update(); save(); };
    listen(handle, 'dblclick', reset);
    listen(handle, 'keydown', event => {
      if (event.key === 'Escape' && drag) { event.preventDefault(); event.stopPropagation(); finish(true); return; }
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End', 'Enter'].includes(event.key)) return;
      event.preventDefault();
      if (event.key === 'Enter') { reset(); return; }
      const step = event.shiftKey ? 32 : 8;
      setWidth(side, event.key === 'Home' ? LIMITS[side][0] : event.key === 'End' ? maxFor(side) :
        sizes[side] + direction * (event.key === 'ArrowRight' ? step : -step));
      save();
    });
  }
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(() => {
    if (drag) finish(true);
    update();
  }) : null;
  observer?.observe(workspace);
  update();
  return {
    update,
    captureWidths: () => ({ ...preferred }),
    restoreWidths(value) {
      preferred = {};
      for (const [side, [min, max]] of Object.entries(LIMITS)) {
        if (Number.isFinite(value?.[side])) preferred[side] = Math.max(min, Math.min(max, value[side]));
      }
      update();
    },
    dispose() { if (disposed) return; finish(true); disposed = true; observer?.disconnect(); listeners.forEach(remove => remove()); },
  };
}
