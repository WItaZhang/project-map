import { parse as parseYaml } from 'yaml';
import { parse as parseToml } from 'smol-toml';
import { parser as pythonParser } from '@lezer/python';
import { parse as parseJavaScript } from '@babel/parser';
import { orderNodes } from './model.js';
import { createDocumentReferenceResolver, scriptLanguage } from './script-references.js';

const EDITABLE = {
  skill: ['名称与 description', '指令正文', '引用资源'],
  agent: ['角色指令', '声明的工具清单', '宿主入口适配'],
  tool: ['函数实现', '参数定义', '原始描述', '注册方式'],
  mcp: ['本地连接配置', '服务定义与注册代码'],
  module: ['脚本实现', '导入关系'],
  config: ['配置项'],
  plugin: ['插件清单'],
  command: ['指令正文'],
  instruction: ['指令正文'],
  hook: ['Hook 配置'],
  resource: ['引用资源'],
};
const HOST = /(?:^|\/)(?:\.mcp\.json|mcp\.json|\.codex\/config\.toml|\.claude\/settings\.json)$/i;
const DENIED = new Set(['.git', '.venv', 'venv', 'node_modules', 'vendor', 'data', '__pycache__', 'dist', 'build']);
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const string = (v) => typeof v === 'string' ? v : '';
const kids = (node) => { const out = []; for (let c = node?.firstChild; c; c = c.nextSibling) out.push(c); return out; };
const child = (node, name) => kids(node).find((n) => n.name === name);
const content = (node, text) => node ? text.slice(node.from, node.to) : '';

function safePath(path) {
  if (typeof path !== 'string' || path.includes('\0')) return null;
  path = path.replaceAll('\\', '/').replace(/^(?:\.\/)+/, '');
  const parts = path.split('/');
  if (!path || path.startsWith('/') || /^[a-z]:/i.test(path) || parts.some((p) => !p || p === '..' || p === '.')) return null;
  if (parts.some((p) => DENIED.has(p.toLowerCase()))) return null;
  const base = parts.at(-1).toLowerCase();
  if (base === 'profile.json' || base.startsWith('.env')) return null;
  return path;
}

function normalizeRelative(path) {
  const out = [];
  for (const part of path.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') { if (!out.length) return null; out.pop(); } else out.push(part);
  }
  return out.join('/');
}

function sourceInfo(text) {
  const starts = [0];
  for (let i = 0; i < text.length; i++) if (text[i] === '\n') starts.push(i + 1);
  const lines = text.split(/\r?\n/);
  return { lines, line(offset) {
    let lo = 0, hi = starts.length;
    while (lo + 1 < hi) { const mid = (lo + hi) >> 1; if (starts[mid] <= offset) lo = mid; else hi = mid; }
    return lo + 1;
  } };
}

function frontmatter(text) {
  const match = /^(?:\uFEFF)?---\s*\r?\n([\s\S]*?)\r?\n---(?:\s*\r?\n|$)/.exec(text);
  if (!match) return {};
  const value = parseYaml(match[1], { maxAliasCount: 0 });
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

// Only synthesized, parsed key names are retained. No original config values or
// comments are copied, including lines inside TOML multiline strings.
function redactConfig(text, parsed) {
  const keys = new Set(), tables = new Set();
  function collect(value, prefix = []) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return;
    for (const key of Object.keys(value)) {
      keys.add(key);
      const parts = [...prefix, key];
      if (value[key] && typeof value[key] === 'object' && !Array.isArray(value[key])) {
        tables.add(parts.join('.'));
        collect(value[key], parts);
      }
    }
  }
  collect(parsed);
  return text.split('\n').map((line) => {
    if (!line.trim()) return '';
    const indent = line.match(/^\s*/)?.[0] ?? '';
    const table = /^\s*\[([\w.-]+)\]\s*(?:#.*)?$/.exec(line);
    if (table && tables.has(table[1])) return `${indent}[${table[1]}]`;
    const key = /^\s*(?:"((?:[^"\\]|\\.)*)"|'([^']*)'|([A-Za-z_][\w-]*))\s*[:=]/.exec(line);
    if (key) {
      let name = key[2] ?? key[3];
      if (key[1] !== undefined) { try { name = JSON.parse(`"${key[1]}"`); } catch { name = null; } }
      if (keys.has(name)) return `${indent}${JSON.stringify(name)}: [值已隐藏]`;
    }
    return `${indent}[值已隐藏]`;
  }).join('\n');
}

function pyString(raw) {
  const match = /^([rRuUbB]*)("""|'''|"|')([\s\S]*)\2$/.exec(raw);
  if (!match || /b/i.test(match[1])) return undefined;
  let value = match[3];
  if (/r/i.test(match[1])) return value;
  value = value.replace(/\\(?:\r?\n|[\\'"abfnrtv]|x[\da-fA-F]{2}|u[\da-fA-F]{4}|U[\da-fA-F]{8}|[0-7]{1,3})/g, (token) => {
    const escaped = token.slice(1);
    const simple = { '\\': '\\', "'": "'", '"': '"', a: '\x07', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t', v: '\v' };
    if (own(simple, escaped)) return simple[escaped];
    if (escaped === '\n' || escaped === '\r\n') return '';
    const number = /^[xuU]/.test(escaped) ? parseInt(escaped.slice(1), 16) : parseInt(escaped, 8);
    return number <= 0x10ffff ? String.fromCodePoint(number) : token;
  });
  return value;
}

function cleanDoc(value) {
  if (typeof value !== 'string') return '';
  const lines = value.replaceAll('\t', '        ').split('\n');
  const indents = lines.slice(1).filter((l) => l.trim()).map((l) => l.length - l.trimStart().length);
  const margin = indents.length ? Math.min(...indents) : 0;
  if (lines.length) lines[0] = lines[0].trimStart();
  for (let i = 1; i < lines.length; i++) lines[i] = lines[i].slice(margin);
  while (lines.length && !lines.at(-1).trim()) lines.pop();
  while (lines.length && !lines[0].trim()) lines.shift();
  return lines.join('\n');
}

function pythonDoc(container, text) {
  const statement = kids(container).find((n) => ![':', 'Comment'].includes(n.name));
  if (statement?.name !== 'ExpressionStatement') return '';
  const strings = kids(statement);
  if (!strings.length || strings.some((n) => n.name !== 'String')) return '';
  const values = strings.map((n) => pyString(content(n, text)));
  return values.every((v) => v !== undefined) ? cleanDoc(values.join('')) : '';
}

function pythonArgs(argList, text, constants = new Map()) {
  const groups = [[]];
  for (const n of kids(argList)) {
    if (['(', ')', 'Comment'].includes(n.name)) continue;
    if (n.name === ',') groups.push([]); else groups.at(-1).push(n);
  }
  const positional = [], named = new Map();
  for (const group of groups.filter((g) => g.length)) {
    let name = null, nodes = group;
    if (group[0].name === 'VariableName' && group[1]?.name === 'AssignOp') { name = content(group[0], text); nodes = group.slice(2); }
    let value;
    if (nodes.length === 1 && nodes[0].name === 'String') value = pyString(content(nodes[0], text));
    if (nodes.length === 1 && nodes[0].name === 'VariableName') value = constants.get(content(nodes[0], text));
    const item = { value, node: nodes[0], raw: nodes.map((n) => content(n, text)).join('') };
    if (name !== null) named.set(name, item); else positional.push(item);
  }
  return { positional, named };
}

function pythonImports(tree, text) {
  const result = [];
  for (const node of kids(tree)) {
    if (node.name !== 'ImportStatement') continue;
    const raw = content(node, text).replace(/#[^\n]*/g, '').replace(/[()\\\r\n]/g, ' ');
    const from = /^from\s+([\w.]+)\s+import\s+([\s\S]+)$/.exec(raw.trim());
    const body = from ? from[2] : raw.replace(/^\s*import\s+/, '');
    for (const part of body.split(',')) {
      const match = /^\s*([\w.*]+)(?:\s+as\s+(\w+))?\s*$/.exec(part);
      if (!match) continue;
      result.push({ source: from ? from[1] : match[1], imported: from ? match[1] : null,
        local: match[2] || (from ? match[1] : match[1].split('.')[0]), from: node.from });
    }
  }
  return result;
}

function pythonAssignments(tree, text) {
  const assignments = new Map();
  for (const node of kids(tree)) {
    if (node.name !== 'AssignStatement') continue;
    const all = kids(node), name = all[0]?.name === 'VariableName' ? content(all[0], text) : null;
    const at = all.findIndex((n) => n.name === 'AssignOp');
    if (name && at >= 0) {
      const list = assignments.get(name) || [];
      list.push({ node, value: all[at + 1] });
      assignments.set(name, list);
    }
  }
  return assignments;
}

function decoratedFunctions(tree, text, prefix = '') {
  const out = [];
  for (const statement of kids(tree)) {
    const wrapper = statement.name === 'DecoratedStatement' ? statement : null;
    const definition = wrapper ? kids(wrapper).find((n) => ['FunctionDefinition', 'ClassDefinition'].includes(n.name)) : statement;
    if (!definition) continue;
    const name = content(child(definition, 'VariableName'), text);
    if (definition.name === 'ClassDefinition') {
      out.push(...decoratedFunctions(child(definition, 'Body'), text, `${prefix}${name}.`));
    } else if (definition.name === 'FunctionDefinition') {
      if (wrapper) out.push({ node: definition, name, qualified: prefix + name, className: prefix.replace(/\.$/, ''),
        decorators: kids(wrapper).filter((n) => n.name === 'Decorator') });
      out.push(...decoratedFunctions(child(definition, 'Body'), text, `${prefix}${name}.`));
    } else {
      out.push(...decoratedFunctions(definition, text, prefix));
    }
  }
  return out;
}

function jsStatic(node) {
  while (node && ['TSAsExpression', 'TSSatisfiesExpression', 'TSNonNullExpression', 'TypeCastExpression'].includes(node.type)) node = node.expression;
  if (node?.type === 'StringLiteral') return node.value;
  if (node?.type === 'TemplateLiteral' && !node.expressions.length) return node.quasis[0]?.value.cooked;
  return undefined;
}
function jsProperty(node, name) {
  if (node?.type !== 'ObjectExpression') return undefined;
  const properties = node.properties.filter((p) => p.type === 'ObjectProperty' && !p.computed && (p.key.name ?? p.key.value) === name);
  return properties.length === 1 ? properties[0].value : undefined;
}
function jsReceiver(node) {
  return node?.type === 'Identifier' ? node.name : null;
}
function walkJS(node, visit, ancestors = []) {
  if (!node || typeof node !== 'object' || typeof node.type !== 'string') return;
  visit(node, ancestors);
  for (const [key, value] of Object.entries(node)) {
    if (['loc', 'extra', 'comments', 'leadingComments', 'trailingComments', 'innerComments'].includes(key)) continue;
    if (Array.isArray(value)) value.forEach(item => walkJS(item, visit, [...ancestors, node]));
    else if (value && typeof value === 'object') walkJS(value, visit, [...ancestors, node]);
  }
}
const jsFunction = node => /(?:Function|Method)/.test(node.type);
function patternNames(node) {
  if (!node) return [];
  if (node.type === 'Identifier') return [node.name];
  if (node.type === 'AssignmentPattern') return patternNames(node.left);
  if (node.type === 'RestElement') return patternNames(node.argument);
  if (node.type === 'ObjectPattern') return node.properties.flatMap(p => patternNames(p.value || p.argument));
  if (node.type === 'ArrayPattern') return node.elements.flatMap(patternNames);
  return [];
}

// Lexical bindings prevent a same-named local from borrowing an outer tool or
// server identity. Constant resolution is deliberately limited to unwritten
// declarations in this file; imported values and runtime expressions stay unknown.
function jsBindings(root) {
  const scopes = new WeakMap();
  const all = [];
  function add(scope, name, value) {
    const values = scope.bindings.get(name) || [];
    values.push(value); scope.bindings.set(name, values); all.push(value);
  }
  function visit(node, scope, parent) {
    if (!node || typeof node !== 'object' || !node.type) return;
    if (node.type === 'FunctionDeclaration' || node.type === 'ClassDeclaration') {
      if (node.id) add(scope, node.id.name, { node, kind: 'declaration' });
    }
    if (node.type === 'Program' || jsFunction(node) || ['BlockStatement', 'CatchClause', 'ForStatement', 'ForOfStatement', 'ForInStatement'].includes(node.type)) {
      scope = { parent: scope, bindings: new Map(), function: node.type === 'Program' || jsFunction(node) };
      for (const name of (node.params || [node.param]).flatMap(patternNames)) add(scope, name, { node, kind: 'parameter' });
    }
    scopes.set(node, scope);
    if (node.type === 'ImportDeclaration') for (const specifier of node.specifiers) add(scope, specifier.local.name, { node: specifier, kind: 'import', source: node.source.value, imported: specifier.imported?.name ?? specifier.imported?.value });
    if (node.type === 'VariableDeclarator') {
      let target = scope;
      if (parent.kind === 'var') while (target && !target.function) target = target.parent;
      for (const name of patternNames(node.id)) add(target, name, { node, kind: parent.kind, init: node.id.type === 'Identifier' ? node.init : null });
    }
    for (const [key, value] of Object.entries(node)) {
      if (['loc', 'extra', 'comments', 'leadingComments', 'trailingComments', 'innerComments'].includes(key)) continue;
      if (Array.isArray(value)) value.forEach(child => visit(child, scope, node));
      else if (value && typeof value === 'object') visit(value, scope, node);
    }
  }
  visit(root, null, null);
  function resolve(name, at) {
    for (let scope = scopes.get(at); scope; scope = scope.parent) if (scope.bindings.has(name)) {
      const values = scope.bindings.get(name); return values.length === 1 ? values[0] : null;
    }
    return null;
  }
  walkJS(root, node => {
    let target = node.type === 'AssignmentExpression' ? node.left : node.type === 'UpdateExpression' ? node.argument : null;
    while (target?.type === 'MemberExpression') target = target.object;
    for (const name of patternNames(target)) { const binding = resolve(name, node); if (binding) binding.written = true; }
  });
  function value(node, seen = new Set()) {
    if (!node) return node;
    if (['TSAsExpression', 'TSSatisfiesExpression', 'TSNonNullExpression', 'TypeCastExpression'].includes(node.type)) return value(node.expression, seen);
    if (node.type !== 'Identifier') return node;
    const binding = resolve(node.name, node);
    if (!binding || binding.kind !== 'const' || binding.written || seen.has(binding)) return undefined;
    seen.add(binding); return value(binding.init, seen);
  }
  return { resolve, value, all };
}

export function analyzeProject(input, { name = 'Project', onProgress } = {}) {
  const started = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const originals = new Map(), infos = new Map(), nodes = new Map(), edges = new Map(), files = Object.create(null);
  const modules = new Map(), python = new Map(), javascript = new Map(), toolRecords = [], extraNotes = new Set();
  let skipped = 0, parseErrors = 0;
  const progress = (phase, done, total) => onProgress?.({ phase, done, total });
  for (const file of input || []) {
    const path = safePath(file.path);
    if (!path || typeof file.text !== 'string') { skipped++; continue; }
    if (originals.has(path)) { skipped++; extraNotes.add('重复文件路径只保留第一份。'); continue; }
    originals.set(path, file.text);
  }
  const paths = [...originals.keys()].sort();
  for (const path of paths) infos.set(path, sourceInfo(originals.get(path)));

  function useFile(path, text = originals.get(path)) { files[path] = text; }
  function makeNode(id, kind, nodeName, description, path, from = 0, to = from, attributes = {}) {
    const info = infos.get(path), text = originals.get(path);
    const end = Math.max(from, (text.slice(0, to).trimEnd().length || from) - 1);
    const source = { path, line: info.line(from), endLine: info.line(end) };
    const node = { id, kind, name: nodeName, description: string(description), source, sources: [source], attributes, editable: EDITABLE[kind], aliases: [] };
    nodes.set(id, node); useFile(path); return node;
  }
  function edge(from, to, type, label, path, offset = 0, basis = 'static', needle = '', customText) {
    if (from === to || !nodes.has(from) || !nodes.has(to)) return;
    const key = `${from}\0${type}\0${to}`;
    if (edges.has(key)) return;
    const info = infos.get(path), line = info.line(offset);
    let evidence = customText ?? info.lines[line - 1]?.trim() ?? '';
    if (evidence.length > 1200) {
      const at = Math.max(0, evidence.indexOf(needle));
      const start = Math.max(0, at - 180);
      evidence = `${start ? '…' : ''}${evidence.slice(start, start + 1200)}…`;
    }
    edges.set(key, { id: `edge:${edges.size + 1}`, from, to, type, label, basis, evidence: { path, line, text: evidence } });
  }
  function sourceAtLine(path, line) {
    const lines = originals.get(path).split('\n');
    return lines.slice(0, Math.max(0, line - 1)).reduce((n, s) => n + s.length + 1, 0);
  }
  function findLine(path, predicate) {
    const i = infos.get(path).lines.findIndex(predicate);
    return i < 0 ? 0 : sourceAtLine(path, i + 1);
  }
  function tool(path, fnName, displayName, description, from, to, attributes, serverId) {
    const id = `tool:${path}:${fnName}:${from}:${attributes.receiver || ''}:${displayName}`;
    const server = serverId && nodes.get(serverId);
    const n = makeNode(id, 'tool', displayName, description, path, from, to, {
      ...attributes, ...(server ? { serverId, serverName: server.name } : {}),
    });
    edge(id, modules.get(path), 'implemented-in', '实现位于', path, from);
    if (serverId) edge(serverId, id, 'registers', '源码注册', path, attributes.registrationOffset ?? from);
    toolRecords.push(n); return n;
  }

  progress('解析源码', 0, paths.length);
  for (let i = 0; i < paths.length; i++) {
    const path = paths[i], text = originals.get(path);
    const language = scriptLanguage(path, text);
    if (language) {
      const id = `module:${path}`;
      modules.set(path, id);
      if (language === 'Python') {
        const tree = pythonParser.parse(text).topNode;
        const imports = pythonImports(tree, text), assignments = pythonAssignments(tree, text);
        const constants = new Map([...assignments].filter(([, a]) => a.length === 1 && a[0].value?.name === 'String').map(([n, a]) => [n, pyString(content(a[0].value, text))]));
        makeNode(id, 'module', path.replace(/\.py$/, ''), pythonDoc(tree, text), path, 0, text.length, { language: 'Python' });
        python.set(path, { tree, imports, assignments, constants, servers: new Map() });
      } else if (language === 'Shell' || language === 'PowerShell') {
        makeNode(id, 'module', path, '', path, 0, text.length, { language });
      } else {
        makeNode(id, 'module', path, '', path, 0, text.length, { language });
        try {
          const plugins = ['decorators-legacy'];
          if (/\.[cm]?tsx?$/i.test(path)) plugins.push('typescript');
          if (/\.[jt]sx$/i.test(path) || /\.[cm]?js$/i.test(path)) plugins.push('jsx');
          const ast = parseJavaScript(text, { sourceType: 'unambiguous', allowReturnOutsideFunction: true, plugins });
          javascript.set(path, { ast, servers: new Map() });
        } catch { parseErrors++; extraNotes.add(`${path}：语法解析未完成，未提取其工具与导入关系。`); }
      }
    }
    if (i % 25 === 0) progress('解析源码', i + 1, paths.length);
  }

  const pythonNames = new Map();
  for (const path of python.keys()) {
    const noExt = path.replace(/\.py$/, '').replace(/\/__init__$/, '');
    const variants = new Set([noExt, noExt.replace(/^src\//, '')]);
    const marker = noExt.lastIndexOf('/src/');
    if (marker >= 0) variants.add(noExt.slice(marker + 5));
    for (const variant of variants) {
      const dotted = variant.replaceAll('/', '.');
      if (!pythonNames.has(dotted)) pythonNames.set(dotted, new Set());
      pythonNames.get(dotted).add(path);
    }
  }
  function pythonModule(path, item) {
    let base;
    if (item.source.startsWith('.')) {
      const dots = item.source.match(/^\.+/)[0].length;
      const parent = path.split('/').slice(0, -1);
      if (dots > parent.length + 1) return null;
      const prefix = parent.slice(0, parent.length - dots + 1);
      base = [...prefix, ...item.source.slice(dots).split('.').filter(Boolean)].join('/');
      const candidates = item.imported && item.imported !== '*' ? [`${base}/${item.imported}`] : [];
      candidates.push(base);
      for (const candidate of candidates) for (const suffix of ['.py', '/__init__.py']) if (python.has(candidate + suffix)) return candidate + suffix;
      return null;
    }
    const candidates = item.imported && item.imported !== '*' ? [`${item.source}.${item.imported}`, item.source] : [item.source];
    for (const candidate of candidates) { const matches = pythonNames.get(candidate); if (matches?.size === 1) return [...matches][0]; }
    return null;
  }
  function jsModule(path, specifier) {
    if (!specifier.startsWith('.')) return null;
    const base = normalizeRelative(`${path.split('/').slice(0, -1).join('/')}/${specifier}`);
    if (!base) return null;
    const candidates = [base, ...['.ts', '.tsx', '.js', '.jsx', '.mts', '.mjs', '.cts', '.cjs'].map((s) => base + s), ...['.ts', '.tsx', '.js', '.jsx', '.mts', '.mjs'].map((s) => `${base}/index${s}`)];
    if (/\.[cm]?js$/.test(base)) candidates.push(base.replace(/js$/, 'ts'), base.replace(/js$/, 'tsx'));
    return candidates.find((p) => modules.has(p)) || null;
  }

  // Configuration endpoints and source instances have separate identities. A
  // matching display name alone never proves that two servers are the same.
  for (const path of paths.filter((p) => HOST.test(p))) {
    const text = originals.get(path);
    let parsed = {};
    try { parsed = /\.toml$/i.test(path) ? parseToml(text) : JSON.parse(text); }
    catch { parseErrors++; extraNotes.add(`${path}：配置解析失败；内容已隐藏，未推断服务。`); }
    const config = makeNode(`config:${path}`, 'config', path, '', path);
    useFile(path, redactConfig(text, parsed));
    const servers = parsed?.mcpServers ?? parsed?.mcp_servers;
    if (!servers || typeof servers !== 'object' || Array.isArray(servers)) continue;
    for (const serverName of Object.keys(servers)) {
      const offset = findLine(path, (line) => line.includes(JSON.stringify(serverName)) || line.trim().startsWith(`[mcp_servers.${serverName}]`));
      const server = makeNode(`mcp:config:${path}:${serverName}`, 'mcp', serverName, '', path, offset, offset, {
        status: '配置已发现 · 未连接服务', origin: 'configuration', metadataSource: '连接配置', configKeys: Object.keys(servers[serverName] || {}),
      });
      useFile(path, redactConfig(text, parsed));
      edge(config.id, server.id, 'configures', '配置声明', path, offset, 'declared', '', `配置服务 ${serverName}（连接值已隐藏）`);
    }
  }

  const docs = [];
  const canonicalDocs = new Map();
  function canonicalDocument(path) {
    const alias = path.replace(/^\.agents\/skills\//, '.claude/skills/').replace(/^\.codex\/agents\//, '.claude/agents/');
    if (alias === path || !originals.has(alias)) return path;
    const text = originals.get(path), other = originals.get(alias);
    const link = normalizeRelative(`${path.split('/').slice(0, -1).join('/')}/${text.trim()}`);
    return text.replaceAll('\r\n', '\n') === other.replaceAll('\r\n', '\n') || link === alias ? alias : path;
  }
  for (const rawPath of paths) {
    const isSkill = /(?:^|\/)SKILL\.md$/.test(rawPath);
    const isAgent = /(?:^|\/)agents\/[^/]+\.md$/.test(rawPath);
    const isCommand = /(?:^|\/)commands\/(?:[^/]+\/)*[^/]+\.md$/.test(rawPath);
    const isInstruction = /(?:^|\/)(?:AGENTS|CLAUDE)\.md$/.test(rawPath);
    if (!isSkill && !isAgent && !isCommand && !isInstruction) continue;
    const path = canonicalDocument(rawPath), kind = isSkill ? 'skill' : isAgent ? 'agent' : isCommand ? 'command' : 'instruction';
    const id = `${kind}:${path}`;
    if (canonicalDocs.has(id)) { if (rawPath !== path) nodes.get(id).aliases.push(rawPath); continue; }
    let metadata = {};
    try { metadata = frontmatter(originals.get(path)); } catch { parseErrors++; extraNotes.add(`${path}：frontmatter 解析失败，未生成描述。`); }
    const fallback = isSkill ? path.split('/').at(-2) || 'SKILL' : isInstruction ? path.split('/').at(-1) : path.split('/').at(-1).replace(/(?:\.agent)?\.md$/, '');
    const attrs = {};
    for (const key of ['tools', 'allowed-tools', 'model']) if (typeof metadata[key] === 'string' || Array.isArray(metadata[key])) attrs[key] = metadata[key];
    const doc = makeNode(id, kind, string(metadata.name) || fallback, string(metadata.description), path, 0, originals.get(path).length, attrs);
    if (rawPath !== path) doc.aliases.push(rawPath);
    canonicalDocs.set(id, doc); docs.push(doc);
  }
  for (const doc of docs.filter((n) => n.kind === 'agent')) {
    const stem = doc.source.path.split('/').at(-1).replace(/\.md$/, '');
    const adapter = `.codex/agents/${stem}.toml`;
    if (originals.has(adapter)) {
      try {
        const meta = parseToml(originals.get(adapter));
        if (meta.name === doc.name) { doc.sources.push({ path: adapter, line: 1, endLine: infos.get(adapter).lines.length, role: '宿主适配' }); useFile(adapter); }
      } catch { extraNotes.add(`${adapter}：未解析宿主适配元数据。`); }
    }
    doc.aliases = [...new Set(doc.aliases)];
  }

  // Plugin defaults are explicit directory conventions, not inferred calls.
  const plugins = [];
  for (const path of paths.filter(p => /(?:^|\/)\.claude-plugin\/plugin\.json$/.test(p))) {
    try {
      const manifest = JSON.parse(originals.get(path));
      const root = path.replace(/(?:^|\/)\.claude-plugin\/plugin\.json$/, '');
      const plugin = makeNode(`plugin:${path}`, 'plugin', string(manifest.name) || root.split('/').at(-1) || name, string(manifest.description), path, 0, originals.get(path).length);
      plugins.push({ plugin, root, manifest });
    } catch { parseErrors++; extraNotes.add(`${path}：插件清单解析失败。`); }
  }
  for (const path of paths.filter(p => /(?:^|\/)hooks(?:\/hooks)?\.json$/.test(p))) {
    try {
      const config = JSON.parse(originals.get(path));
      if (!config.hooks || typeof config.hooks !== 'object' || Array.isArray(config.hooks)) continue;
      for (const [event, groups] of Object.entries(config.hooks)) {
        if (!Array.isArray(groups)) continue;
        for (const [index, group] of groups.entries()) {
          const offset = findLine(path, line => line.includes(JSON.stringify(event)));
          makeNode(`hook:${path}:${event}:${index}`, 'hook', event, string(group.matcher), path, offset, offset, { event, matcher: string(group.matcher), handlers: Array.isArray(group.hooks) ? group.hooks.length : 0 });
        }
      }
    } catch { parseErrors++; extraNotes.add(`${path}：Hook 配置解析失败。`); }
  }
  for (const { plugin, root, manifest } of plugins) {
    const prefix = root ? root + '/' : '';
    for (const node of nodes.values()) {
      if (!['skill', 'agent', 'command', 'hook', 'instruction'].includes(node.kind) || !node.source.path.startsWith(prefix)) continue;
      // A nested plugin owns its own components.
      if (plugins.some(other => other.plugin !== plugin && other.root.startsWith(prefix) && other.root.length > root.length && node.source.path.startsWith(other.root + '/'))) continue;
      const relative = node.source.path.slice(prefix.length);
      const conventional = /^(?:skills|agents|commands|hooks)\//.test(relative) || /^(?:AGENTS|CLAUDE)\.md$/.test(relative);
      const declared = ['skills', 'agents', 'commands', 'hooks'].some(key => [manifest[key]].flat().some(value => typeof value === 'string' && relative.startsWith(value.replace(/^\.\//, '').replace(/\/$/, ''))));
      if (declared) edge(plugin.id, node.id, 'contains', '插件包含', plugin.source.path, 0, 'declared');
      else if (conventional) edge(plugin.id, node.id, 'contains', '插件包含', plugin.source.path, 0, 'directory-convention', '', `${plugin.source.path} → ${relative}`);
    }
  }
  for (const path of paths.filter(p => /(?:^|\/)\.claude-plugin\/marketplace\.json$/.test(p))) {
    try {
      const manifest = JSON.parse(originals.get(path));
      const catalog = makeNode(`config:${path}`, 'config', string(manifest.name) || 'marketplace', '', path, 0, originals.get(path).length);
      const root = path.replace(/(?:^|\/)\.claude-plugin\/marketplace\.json$/, '');
      for (const entry of Array.isArray(manifest.plugins) ? manifest.plugins : []) {
        if (typeof entry.source !== 'string' || !entry.source.startsWith('./')) continue;
        const targetRoot = normalizeRelative(`${root}/${entry.source}`);
        const target = plugins.find(p => p.root === targetRoot);
        if (target) edge(catalog.id, target.plugin.id, 'declares-plugin', '声明插件', path, findLine(path, line => line.includes(JSON.stringify(entry.source))), 'declared');
      }
    } catch { parseErrors++; extraNotes.add(`${path}：插件清单解析失败。`); }
  }
  // Resolve only paths that actually exist in this imported snapshot. External
  // links and dynamic paths never cause reads or become speculative edges.
  const documentReferences = createDocumentReferenceResolver(paths, modules.keys());
  const sourceNodes = new Map();
  for (const node of nodes.values()) if (node.kind !== 'tool' && !sourceNodes.has(node.source.path)) sourceNodes.set(node.source.path, node);
  for (const doc of docs) {
    const path = doc.source.path, text = originals.get(path);
    for (const reference of documentReferences(text, path, doc.kind === 'skill')) {
      const targetPath = reference.path;
      if (HOST.test(targetPath)) continue;
      let target = sourceNodes.get(targetPath);
      if (!target) {
        target = makeNode(`resource:${targetPath}`, 'resource', targetPath.split('/').at(-1), '', targetPath, 0, originals.get(targetPath).length);
        sourceNodes.set(targetPath, target);
      }
      edge(doc.id, target.id, 'references-file', modules.has(targetPath) ? '引用脚本' : '引用文件', path, reference.offset, 'text-reference', reference.raw);
    }
  }

  // Python: direct imports and statically named, single-assignment MCP instances.
  for (const [path, state] of python) {
    const text = originals.get(path);
    for (const item of state.imports) {
      const target = pythonModule(path, item);
      if (target) edge(modules.get(path), modules.get(target), 'imports', '静态导入', path, item.from);
    }
    for (const [binding, assignments] of state.assignments) {
      if (assignments.length !== 1 || assignments[0].value?.name !== 'CallExpression') continue;
      const { node, value } = assignments[0];
      const callee = kids(value).find((n) => n.name !== 'ArgList');
      const spelling = content(callee, text), imported = state.imports.find((x) => x.local === spelling);
      const recognized = imported && /^(?:fastmcp|mcp)(?:\.|$)/.test(imported.source) && ['FastMCP', 'MCPServer', 'Server'].includes(imported.imported);
      if (!recognized) continue;
      const args = pythonArgs(child(value, 'ArgList'), text, state.constants);
      const serverName = (args.named.get('name') || args.positional[0])?.value;
      if (typeof serverName !== 'string') continue;
      const server = makeNode(`mcp:source:${path}:${binding}`, 'mcp', serverName, '', path, node.from, node.to, { binding, origin: 'source', metadataSource: 'Python 服务实例', status: '源码已发现 · 未连接服务' });
      state.servers.set(binding, server.id);
      edge(server.id, modules.get(path), 'implemented-in', '服务实现', path, node.from);
    }
  }

  const tierTools = new Map();
  for (const [path, state] of python) {
    const text = originals.get(path);
    for (const fn of decoratedFunctions(state.tree, text)) {
      for (const decorator of fn.decorators) {
        const argList = child(decorator, 'ArgList');
        const prefix = text.slice(decorator.from + 1, argList?.from ?? decorator.to).trim();
        const args = pythonArgs(argList, text, state.constants);
        let displayName = fn.name, description = pythonDoc(child(fn.node, 'Body'), text), serverId, tier;
        if (prefix === '_tool' && fn.className === 'Toolbox') {
          tier = args.positional[0]?.value;
          if (!['read', 'prepare', 'commit'].includes(tier)) continue;
        } else if (/^[A-Za-z_]\w*\.tool$/.test(prefix)) {
          const nameArg = args.named.get('name') || args.positional[0];
          if (nameArg && typeof nameArg.value !== 'string') { extraNotes.add('动态工具名称未建立节点；未把函数名猜作注册名。'); continue; }
          if (nameArg) displayName = nameArg.value;
          if (args.named.has('description')) description = string(args.named.get('description').value);
          // A class body may shadow a module-level receiver. Without class
          // scope resolution, retain the tool metadata but omit that binding.
          serverId = !fn.className ? state.servers.get(prefix.split('.')[0]) : undefined;
        } else {
          const imported = state.imports.find(item => item.local === prefix);
          const framework = imported && /^(?:agents|langchain(?:_core)?|claude_agent_sdk)(?:\.|$)/.test(imported.source);
          if (!framework || !['tool', 'function_tool'].includes(imported.imported)) continue;
          const nameArg = args.named.get('name_override') || args.named.get('name') || args.positional[0];
          if (nameArg && typeof nameArg.value !== 'string') { extraNotes.add('动态工具名称未建立节点；未把函数名猜作注册名。'); continue; }
          if (nameArg) displayName = nameArg.value;
          const descriptionArg = args.named.get('description_override') || args.named.get('description') || (imported.source === 'claude_agent_sdk' ? args.positional[1] : null);
          if (descriptionArg) description = string(descriptionArg.value);
        }
        const params = child(fn.node, 'ParamList');
        const record = tool(path, fn.qualified, displayName, description, fn.node.from, fn.node.to, {
          symbol: fn.qualified, signature: content(params, text), language: 'Python',
          receiver: tier ? '_tool' : prefix.split('.')[0], registrationOffset: decorator.from,
          ...(tier ? { tier, registry: '@_tool 源码声明' } : { registry: `@${prefix}` }),
        }, serverId);
        if (tier) { if (!tierTools.has(path)) tierTools.set(path, []); tierTools.get(path).push(record); }
      }
    }
  }

  // Explicit Toolbox adapter: require SERVER_NAME, an import of that Toolbox,
  // and add_tool in the same server module. This is a candidate registry, not a
  // claim that a runtime profile exposes every member.
  for (const [path, state] of python) {
    const serverName = state.constants.get('SERVER_NAME');
    if (typeof serverName !== 'string') continue;
    const toolbox = state.imports.filter((item) => item.imported === 'Toolbox').map((item) => pythonModule(path, item)).filter((p) => tierTools.has(p));
    if (toolbox.length !== 1) continue;
    let registration;
    function locate(node) {
      if (registration) return;
      if (node.name === 'CallExpression') {
        const head = kids(node).find((n) => n.name !== 'ArgList');
        if (/\badd_tool$/.test(content(head, originals.get(path)))) registration = node;
      }
      for (const c of kids(node)) locate(c);
    }
    locate(state.tree);
    if (!registration) continue;
    const server = makeNode(`mcp:source:${path}:Toolbox-registry`, 'mcp', serverName, pythonDoc(state.tree, originals.get(path)), path, registration.from, registration.to, {
      origin: 'source', metadataSource: 'Toolbox 注册适配', status: '源码已发现 · 未连接服务', exposure: '源码候选清单；实际暴露集可能受 profile 限制',
    });
    edge(server.id, modules.get(path), 'implemented-in', '服务实现', path, registration.from);
    for (const record of tierTools.get(toolbox[0])) {
      record.attributes.serverId = server.id; record.attributes.serverName = serverName;
      edge(server.id, record.id, 'registers', '源码注册候选', path, registration.from, 'registry-adapter');
    }
  }

  for (const [path, state] of javascript) {
    const text = originals.get(path), body = state.ast.program.body;
    const imports = body.filter((n) => n.type === 'ImportDeclaration');
    for (const declaration of imports) {
      const target = jsModule(path, declaration.source.value);
      if (target) edge(modules.get(path), modules.get(target), 'imports', '静态导入', path, declaration.start);
    }
    const declarations = body.flatMap((n) => n.type === 'ExportNamedDeclaration' ? [{ node: n.declaration, exported: true }] : [{ node: n, exported: false }]);
    const variables = declarations.filter((x) => x.node?.type === 'VariableDeclaration').flatMap((x) => x.node.declarations.map((d) => ({ declaration: d, exported: x.exported, kind: x.node.kind })));
    const bindings = jsBindings(state.ast.program);
    const staticValue = node => jsStatic(bindings.value(node));
    const property = (node, key) => jsProperty(bindings.value(node), key);
    const importedName = (local, packages, at) => {
      const binding = bindings.resolve(local, at);
      return binding?.kind === 'import' && packages.some(pkg => binding.source === pkg || binding.source.startsWith(pkg + '/')) ? binding.imported : undefined;
    };
    const serverBindings = new Map();
    for (const binding of bindings.all) {
      const d = binding.node;
      if (d.type !== 'VariableDeclarator' || d.id.type !== 'Identifier' || bindings.resolve(d.id.name, d) !== binding || binding.written || d.init?.type !== 'NewExpression' || d.init.callee.type !== 'Identifier') continue;
      const imported = importedName(d.init.callee.name, ['@modelcontextprotocol/sdk', '@modelcontextprotocol/server'], d.init);
      if (!['McpServer', 'Server'].includes(imported)) continue;
      const serverName = staticValue(property(d.init.arguments[0], 'name'));
      if (typeof serverName !== 'string') continue;
      const server = makeNode(`mcp:source:${path}:${d.id.name}:${d.start}`, 'mcp', serverName, '', path, d.start, d.end, { binding: d.id.name, origin: 'source', metadataSource: 'JavaScript 服务实例', status: '源码已发现 · 未连接服务' });
      serverBindings.set(binding, server.id); edge(server.id, modules.get(path), 'implemented-in', '服务实现', path, d.start);
    }
    const sdkServers = new Map();
    walkJS(state.ast.program, call => {
      if (call.type !== 'CallExpression' || call.callee.type !== 'Identifier' || importedName(call.callee.name, ['@anthropic-ai/claude-agent-sdk'], call) !== 'createSdkMcpServer') return;
      const serverName = staticValue(property(call.arguments[0], 'name'));
      if (typeof serverName !== 'string') return;
      const server = makeNode(`mcp:source:${path}:sdk:${call.start}`, 'mcp', serverName, '', path, call.start, call.end, { origin: 'source', metadataSource: 'JavaScript 服务实例', status: '源码已发现 · 未连接服务' });
      sdkServers.set(call, server.id);
      edge(server.id, modules.get(path), 'implemented-in', '服务实现', path, call.start);
    });
    walkJS(state.ast.program, (call, ancestors) => {
      if (call.type !== 'CallExpression') return;
      if (call.callee.type === 'MemberExpression' && !call.callee.computed) {
        const method = call.callee.property.name, receiver = jsReceiver(call.callee.object);
        if (!receiver || !['registerTool', 'tool'].includes(method)) return;
        const toolName = staticValue(call.arguments[0]);
        if (typeof toolName !== 'string') { extraNotes.add('动态工具名称未建立节点；未推断注册结果。'); return; }
        const description = method === 'registerTool' ? staticValue(property(call.arguments[1], 'description')) : staticValue(call.arguments[1]);
        tool(path, `${receiver}.${method}`, toolName, description, call.start, call.end, {
          language: /tsx?$/.test(path) ? 'TypeScript' : 'JavaScript', receiver, registry: `${receiver}.${method}`, registrationOffset: call.start,
        }, serverBindings.get(bindings.resolve(receiver, call)));
      } else if (call.callee.type === 'Identifier') {
        const callee = call.callee.name;
        const imported = importedName(callee, ['@anthropic-ai/claude-agent-sdk', '@openai/agents', '@langchain/core'], call);
        if (imported !== 'tool') return;
        const object = bindings.value(call.arguments[0]);
        const toolName = object?.type === 'ObjectExpression' ? staticValue(property(object, 'name')) : staticValue(object);
        if (typeof toolName !== 'string') return;
        const description = object?.type === 'ObjectExpression' ? staticValue(property(object, 'description')) : staticValue(call.arguments[1]);
        const sdkCall = ancestors.findLast(n => sdkServers.has(n));
        const toolsArray = sdkCall && jsProperty(sdkCall.arguments[0], 'tools');
        const serverId = toolsArray?.type === 'ArrayExpression' && toolsArray.elements.includes(call) ? sdkServers.get(sdkCall) : undefined;
        tool(path, callee, toolName, description, call.start, call.end, { language: 'JavaScript / TypeScript', receiver: callee, registry: `${callee}()`, registrationOffset: call.start }, serverId);
      }
    });
    for (const { declaration: d, exported, kind } of variables) {
      if (!exported || kind !== 'const' || d.id.type !== 'Identifier' || d.init?.type !== 'CallExpression' || d.init.callee.type !== 'Identifier') continue;
      const callee = d.init.callee.name;
      if (importedName(callee, ['@anthropic-ai/claude-agent-sdk', '@openai/agents', '@langchain/core'], d.init) === 'tool') continue;
      const importedTool = imports.some((n) => n.specifiers.some((s) => s.type === 'ImportSpecifier' && s.local.name === callee && (s.imported.name ?? s.imported.value) === 'tool'));
      if (callee !== 'tool' && !importedTool) continue;
      const object = d.init.arguments[0];
      if (object?.type !== 'ObjectExpression') continue;
      const description = jsStatic(jsProperty(object, 'description'));
      tool(path, d.id.name, d.id.name, description, d.start, d.end, { language: 'JavaScript / TypeScript', symbol: d.id.name, registry: 'export const · tool()', receiver: callee });
    }
  }

  const byDocumentName = new Map();
  for (const doc of docs) {
    if (!byDocumentName.has(doc.name)) byDocumentName.set(doc.name, []);
    byDocumentName.get(doc.name).push(doc);
  }
  const byToolName = new Map();
  for (const record of toolRecords) { if (!byToolName.has(record.name)) byToolName.set(record.name, []); byToolName.get(record.name).push(record); }
  function targets(token) {
    const mcp = /^mcp__(.+?)__(.+)$/.exec(token);
    let matches = byToolName.get(mcp ? mcp[2] : token) || [];
    if (mcp) matches = matches.filter((n) => n.attributes.serverName === mcp[1]);
    return matches.length === 1 ? matches : [];
  }
  for (const doc of docs) {
    const path = doc.source.path, text = originals.get(path), lines = infos.get(path).lines;
    const declared = [doc.attributes.tools, doc.attributes['allowed-tools']].flatMap((v) => Array.isArray(v) ? v : typeof v === 'string' ? v.split(/[,\s]+/) : []).filter((v) => typeof v === 'string');
    for (const token of declared) {
      for (const target of targets(token)) {
        const offset = findLine(path, (line) => line.includes(token));
        edge(doc.id, target.id, 'declares-tool', '指令声明可用', path, offset, 'declared', token);
      }
    }
    let fenced = false;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (/^\s*```/.test(line)) { fenced = !fenced; continue; }
      const code = fenced ? [line] : [...line.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
      const tokens = new Set();
      for (const part of code) for (const token of part.matchAll(/[A-Za-z_]\w*(?:[-][A-Za-z_]\w*)*/g)) tokens.add(token[0]);
      for (const mcp of line.matchAll(/mcp__[A-Za-z0-9_-]+__[A-Za-z0-9_-]+/g)) tokens.add(mcp[0]);
      for (const token of tokens) for (const target of targets(token)) {
        if (declared.some((v) => targets(v).some((n) => n.id === target.id))) continue;
        edge(doc.id, target.id, 'mentions-tool', '正文提及', path, sourceAtLine(path, i + 1), 'text-reference', token);
      }
    }
    for (let i = 0; i < lines.length; i++) {
      const tokens = new Set([...lines[i].matchAll(/`([^`]+)`|[/$]([\p{L}\p{N}_.-]+)|(?<![\w-])([A-Za-z0-9_]+(?:-[A-Za-z0-9_]+)+)(?![\w-])/gu)].map(match => match[1] || match[2] || match[3]));
      for (const token of tokens) for (const other of byDocumentName.get(token) || []) {
        if (other.id === doc.id) continue;
        const explicit = lines[i].includes('`' + token + '`') || lines[i].includes('/' + token) || lines[i].includes('$' + token);
        if (explicit || other.kind === 'agent') edge(doc.id, other.id, 'mentions-document', '正文提及', path, sourceAtLine(path, i + 1), 'text-reference', token);
      }
    }
  }

  // Useful project config entry points, without pretending they are effective
  // runtime values or attaching them to tools by filename similarity.
  for (const path of paths) {
    if (HOST.test(path) || nodes.has(`config:${path}`)) continue;
    if (!/^(?:package\.json|pyproject\.toml|(?:configs?|settings)\/[^/]+\.(?:ya?ml|json|toml))$/.test(path)) continue;
    makeNode(`config:${path}`, 'config', path, '', path);
  }
  // A later node must never restore an original host config into the file map.
  const redactedPaths = Object.keys(files).filter((p) => HOST.test(p));
  for (const path of redactedPaths) {
    let parsed = {};
    try { parsed = /\.toml$/i.test(path) ? parseToml(originals.get(path)) : JSON.parse(originals.get(path)); } catch { /* redact even invalid files */ }
    files[path] = redactConfig(originals.get(path), parsed);
  }
  const counts = {};
  for (const node of nodes.values()) counts[node.kind] = (counts[node.kind] || 0) + 1;
  const ended = typeof performance !== 'undefined' ? performance.now() : Date.now();
  progress('完成', paths.length, paths.length);
  return {
    meta: { name, scannedAt: new Date().toISOString(), llmCalls: 0, counts, redactedPaths,
      notes: [
        '名称与描述来自 frontmatter、Python docstring 和静态字符串；缺失时留空，没有生成摘要。',
        '支持 Skill、Agent、指令、插件、Hook、MCP 配置及 Python / JS / TS 静态工具定义。',
        '导入边只解析项目内静态路径；动态注册、运行时调用、依赖注入及完整影响范围未推断。',
        '声明可用、正文提及与源码注册均不是运行记录，也不代表宿主已实施工具权限隔离。',
        '配置服务与源码实例分别标识；同名服务不自动合并。未启动或连接任何 MCP。',
        '仅已知宿主别名且内容相同的 Skill/Agent 去重；不同位置的同名对象分别保留。',
        '宿主连接配置仅保留解析出的键名，值和注释已隐藏；data、vendor、.env、profile.json 等不扫描。',
        ...extraNotes,
      ], stats: { filesRead: Object.keys(files).length, inputFiles: paths.length, skippedFiles: skipped, edges: edges.size, parseErrors, scanMs: Math.round(ended - started) } },
    nodes: orderNodes([...nodes.values()], [...edges.values()]), edges: [...edges.values()], files,
  };
}
