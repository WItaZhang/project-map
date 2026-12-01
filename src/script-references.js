const SCRIPT_EXTENSION = /\.(?:py|[cm]?[jt]sx?|sh|bash|zsh|ps1)$/i;
const RESOURCE_EXTENSION = /\.(?:md|json|ya?ml|toml)$/i;
const SEPARATOR = /[\s[\]()<>;,|&=!?，。；、：“”‘’]/u;

export function isExtensionlessScriptPath(path) {
  const parts = path.split('/');
  return parts.length > 1 && !parts.at(-1).includes('.') && parts.slice(0, -1).some(part => part === 'scripts' || part === 'bin');
}

function interpreterLanguage(name) {
  if (/^python(?:\d+(?:\.\d+)*)?$/.test(name)) return 'Python';
  if (/^(?:node|nodejs|bun|deno)$/.test(name)) return 'JavaScript';
  if (/^(?:sh|bash|dash|zsh|ksh)$/.test(name)) return 'Shell';
  if (/^(?:pwsh|powershell)$/.test(name)) return 'PowerShell';
}

export function scriptLanguage(path, text = '') {
  if (/\.py$/i.test(path)) return 'Python';
  if (/\.[cm]?tsx?$/i.test(path)) return 'TypeScript';
  if (/\.[cm]?jsx?$/i.test(path)) return 'JavaScript';
  if (/\.(?:sh|bash|zsh)$/i.test(path)) return 'Shell';
  if (/\.ps1$/i.test(path)) return 'PowerShell';
  if (!isExtensionlessScriptPath(path)) return undefined;
  const firstLine = text.slice(0, 1024).replace(/^\uFEFF/, '').split(/\r?\n/, 1)[0];
  const match = /^#![ \t]*(\/[^\s]+)(?:[ \t]+(.*))?$/.exec(firstLine);
  if (!match) return undefined;
  let interpreter = match[1].split('/').at(-1);
  if (interpreter === 'env') {
    const args = (match[2] || '').trim().split(/[ \t]+/);
    if (args[0] === '-S' || args[0] === '--split-string') args.shift();
    interpreter = args[0];
  }
  return interpreterLanguage(interpreter || '');
}

function normalizeRelative(path) {
  const parts = [];
  for (const part of path.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') { if (!parts.length) return undefined; parts.pop(); }
    else parts.push(part);
  }
  return parts.join('/');
}

// Consume a complete expression, including whitespace, rather than extracting
// a plausible filename from an unknown command substitution or variable.
function expressionEnd(text, start, open, close) {
  let depth = 1, quote = '';
  for (let i = start + 1; i < text.length; i++) {
    const c = text[i];
    if (c === '\\') { i++; continue; }
    if (quote) { if (c === quote) quote = ''; continue; }
    if (c === '"' || c === "'") { quote = c; continue; }
    if (c === open) depth++;
    if (c === close && --depth === 0) return i + 1;
  }
  return text.length;
}

function* words(text, offset, explicit = false, markdown = false) {
  for (let i = 0; i < text.length;) {
    if (SEPARATOR.test(text[i])) { i++; continue; }
    const start = i;
    // URL query punctuation must not expose its path-shaped parameter values.
    if (/^[a-z][a-z\d+.-]*:\/\//i.test(text.slice(i, i + 48))) {
      while (i < text.length && !/\s/.test(text[i])) i++;
      continue;
    }
    let value = '', quoted = false, invalid = false;
    while (i < text.length) {
      const c = text[i];
      if (c === '[' && value.includes('$')) {
        i = expressionEnd(text, i, '[', ']'); invalid = true; continue;
      }
      if (SEPARATOR.test(c)) break;
      if (c === '$' && (text[i + 1] === '(' || text[i + 1] === '{')) {
        const open = text[i + 1], end = expressionEnd(text, i + 1, open, open === '(' ? ')' : '}');
        value += text.slice(i, end); i = end;
        if (open === '(') invalid = true;
        continue;
      }
      if (c === '`') {
        const end = text.indexOf('`', i + 1);
        i = end < 0 ? text.length : end + 1; invalid = true;
        continue;
      }
      if (c === '"' || c === "'") {
        const quote = c; quoted = true; i++;
        let closed = false;
        while (i < text.length) {
          if (text[i] === quote) { i++; closed = true; break; }
          if (text[i] === '\\' && (text[i + 1] === quote || text[i + 1] === ' ')) i++;
          value += text[i++];
        }
        if (!closed) invalid = true;
        continue;
      }
      if (c === '\\' && /\s/.test(text[i + 1] || '')) { value += text[i + 1]; i += 2; continue; }
      value += c; i++;
    }
    if (!invalid && value.length <= 1024) yield { value, offset: offset + start, raw: text.slice(start, i), explicit: explicit || quoted, markdown };
  }
}

function pythonModuleInvocation(text, offset) {
  const tokens = words(text, offset, true), prefix = [];
  const take = () => { const token = tokens.next().value; if (token) prefix.push(token); return token; };
  let interpreter = take();
  if (!interpreter || !/^[ \t]*$/.test(text.slice(0, interpreter.offset - offset))) return undefined;
  if (interpreter.value === 'uv' || interpreter.value === 'poetry') {
    if (take()?.value !== 'run') return undefined;
    interpreter = take();
  }
  if (!interpreter || !/^python(?:\d+(?:\.\d+)*)?(?:\.exe)?$/.test(interpreter.value)) return undefined;
  let option = take(), supported = true;
  // Flags can change Python's import path. Do not resolve those invocations,
  // but still mark their -m operand so it cannot fall back to a filename.
  while (option?.value.startsWith('-') && option.value !== '-m' && prefix.length < 20) {
    supported = false; option = take();
  }
  if (option?.value !== '-m') return undefined;
  // Prefix tokens must be literal, adjacent command words. In particular,
  // quoted command strings and skipped substitutions cannot become commands.
  if (prefix.some(token => token.raw !== token.value)) return undefined;
  const operand = take();
  if (!operand) return undefined;
  for (let i = 1; i < prefix.length; i++) {
    const previous = prefix[i - 1], next = prefix[i];
    if (!/^[ \t]+$/.test(text.slice(previous.offset - offset + previous.raw.length, next.offset - offset))) return undefined;
  }
  const following = text[operand.offset - offset + operand.raw.length];
  return { ...operand, literalBoundary: supported && (following === undefined || /^[ \t]$/.test(following)) };
}

function blockedModuleCommandLines(lines) {
  const blocked = new Set();
  const continued = line => {
    let end = line.length;
    while (end > 0 && line.charCodeAt(end - 1) === 92) end--;
    return ((line.length - end) % 2) === 1;
  };
  const unclosedQuote = line => {
    let quote = '';
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '\\' && quote !== "'") { i++; continue; }
      if (quote) { if (c === quote) quote = ''; continue; }
      if (c === '#' && (i === 0 || /\s/.test(line[i - 1]))) break;
      if (c === '"' || c === "'" || c === '`') quote = c;
    }
    return !!quote;
  };
  for (let i = 0; i < lines.length; i++) {
    if (i && continued(lines[i - 1])) blocked.add(i);
    const opening = /^\s{0,3}(`{3,}|~{3,})([^\s]*)/.exec(lines[i]);
    if (!opening) continue;
    const marker = opening[1], start = i + 1;
    let end = start;
    let unsafe = !/^(?:|sh|bash|zsh|shell|console|terminal|text|powershell|pwsh|ps1|cmd|bat)$/i.test(opening[2]);
    for (; end < lines.length; end++) {
      const close = /^\s{0,3}(`{3,}|~{3,})\s*$/.exec(lines[end])?.[1];
      if (close?.[0] === marker[0] && close.length >= marker.length) break;
      // A shell heredoc or multiline quoted value contains data, not standalone
      // command lines. Without a shell parser, omit module inference for it.
      if (lines[end].includes('<<') || unclosedQuote(lines[end])) unsafe = true;
      if (end > start && continued(lines[end - 1])) blocked.add(end);
    }
    if (unsafe) for (let line = start; line < end; line++) blocked.add(line);
    i = end;
  }
  return blocked;
}

function* lineReferences(line, offset, fenced, referenceLabels) {
  if (fenced) {
    yield { value: line, raw: line, offset, command: true };
    yield* words(line, offset, true); return;
  }
  // Brackets cannot nest in the label pattern: malformed '[' runs stay linear.
  const links = /!?\[[^\[\]\r\n]*\]\(/g;
  const events = [];
  for (let match; (match = links.exec(line));) {
    const open = links.lastIndex - 1, end = expressionEnd(line, open, '(', ')');
    const closed = line[end - 1] === ')';
    const destination = line.slice(open + 1, closed ? end - 1 : end).trim();
    events.push({ start: match.index, end, destination, offset: offset + open + 1, closed });
    links.lastIndex = end;
  }
  // A Markdown link's label is not itself a local filename. Reference-style
  // links are resolved from the explicit path on their definition line.
  const referenceLinks = /\[([^\[\]\r\n]*)\](?:\[([^\[\]\r\n]*)\])?/g;
  for (const match of line.matchAll(referenceLinks)) {
    const label = match[1].trim().replace(/\s+/g, ' ').toLowerCase();
    if (line[match.index + match[0].length] !== '(' && (match[2] !== undefined || referenceLabels.has(label))) {
      events.push({ start: match.index, end: match.index + match[0].length, closed: false });
    }
  }
  events.sort((a, b) => a.start - b.start || b.end - a.end);
  const orderedEvents = [];
  for (const event of events) if (!orderedEvents.length || event.start >= orderedEvents.at(-1).end) orderedEvents.push(event);
  let cursor = 0, event = 0;
  while (cursor < line.length) {
    const nextLink = orderedEvents[event];
    const tick = line.indexOf('`', cursor);
    const next = Math.min(nextLink?.start ?? line.length, tick < 0 ? line.length : tick);
    if (cursor === 0 && next > cursor) yield { value: line.slice(cursor, next), raw: line.slice(cursor, next), offset: offset + cursor, command: true };
    yield* words(line.slice(cursor, next), offset + cursor, false, true);
    if (next === line.length) break;
    if (nextLink && next === nextLink.start) {
      if (nextLink.closed) {
        const destination = nextLink.destination;
        if (destination.startsWith('<') && destination.includes('>')) {
          yield { value: destination.slice(1, destination.indexOf('>')), raw: destination, offset: nextLink.offset, explicit: true, link: true };
        } else {
          yield { value: destination, raw: destination, offset: nextLink.offset, explicit: true, link: true, firstWordFallback: true };
        }
      }
      cursor = nextLink.end; event++; continue;
    }
    let count = 1;
    while (line[next + count] === '`') count++;
    const marker = '`'.repeat(count), end = line.indexOf(marker, next + count);
    if (end < 0) { cursor = line.length; continue; }
    const body = line.slice(next + count, end);
    yield { value: body, raw: body, offset: offset + next + count, explicit: true, code: true };
    cursor = end + count;
    while (orderedEvents[event]?.start < cursor) event++;
  }
}

/** A snapshot-only resolver. It never reads files or evaluates commands. */
export function createDocumentReferenceResolver(paths, scriptPaths) {
  const imported = new Set(paths), scripts = new Set(scriptPaths);
  const roots = new Set(paths.filter(path => /(?:^|\/)SKILL\.md$/.test(path)).map(path => path.split('/').slice(0, -1).join('/')));
  const scoped = new Map();
  for (const path of scripts) {
    let parent = path.split('/').slice(0, -1).join('/');
    while (!roots.has(parent) && parent) parent = parent.split('/').slice(0, -1).join('/');
    if (!roots.has(parent)) continue;
    if (!scoped.has(parent)) scoped.set(parent, new Map());
    const byName = scoped.get(parent), name = path.split('/').at(-1);
    if (!byName.has(name)) byName.set(name, []);
    byName.get(name).push(path);
  }
  return function* references(text, documentPath, skill = false) {
    const parent = documentPath.split('/').slice(0, -1).join('/');
    const lines = text.split('\n');
    const blockedCommands = blockedModuleCommandLines(lines);
    const referenceLabels = new Set(lines.flatMap(line => {
      const label = /^\s{0,3}\[([^\[\]\r\n]+)\]:/.exec(line)?.[1];
      return label ? [label.trim().replace(/\s+/g, ' ').toLowerCase()] : [];
    }));
    const acceptable = path => path && path !== documentPath && imported.has(path) && (scripts.has(path) || RESOURCE_EXTENSION.test(path));
    function resolveModule(operand) {
      if (!operand.literalBoundary) return undefined;
      if (!/^[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*$/.test(operand.value)) return undefined;
      const modulePath = operand.value.replaceAll('.', '/');
      const candidates = ['', 'src/'].flatMap(root => [`${root}${modulePath}.py`, `${root}${modulePath}/__main__.py`]);
      const matches = candidates.filter(path => imported.has(path) && scripts.has(path));
      return matches.length === 1 ? matches[0] : undefined;
    }
    function resolve(candidate) {
      let token = candidate.value.trim();
      if (!token || token.length > 1024) return undefined;
      if (candidate.link) { try { token = decodeURIComponent(token); } catch { return undefined; } }
      token = token.replaceAll('\\', '/').replace(/\.+$/, '').replace(/:\d+(?::\d+)?$/, '');
      // Strip only a complete emphasis pair in Markdown prose. Code spans,
      // code fences and link destinations retain their literal path syntax;
      // internal wildcards and unknown prefixes still fail normal resolution.
      if (candidate.markdown) {
        const emphasis = /^(\*\*|__|\*|_)(.+)\1:?$/.exec(token);
        if (emphasis) token = emphasis[2];
      }
      const fragment = token.indexOf('#');
      if (fragment >= 0 && (SCRIPT_EXTENSION.test(token.slice(0, fragment)) || RESOURCE_EXTENSION.test(token.slice(0, fragment)))) token = token.slice(0, fragment);
      const knownRoot = /^\$(?:\{CLAUDE_SKILL_DIR\}|CLAUDE_SKILL_DIR)(?=\/|$)/.exec(token);
      if (knownRoot) {
        if (!skill) return undefined;
        token = token.slice(knownRoot[0].length).replace(/^\//, '');
      }
      if (!token || /^[\/~]/.test(token) || /[\x00-\x1f\x7f:$*?{}\[\]<>|]/.test(token) || /%[^%]+%/.test(token)) return undefined;
      if (knownRoot) {
        const path = normalizeRelative(`${parent}/${token}`);
        return acceptable(path) ? path : undefined;
      }
      if (skill && !token.includes('/') && (SCRIPT_EXTENSION.test(token) || (candidate.explicit && scoped.get(parent)?.has(token)))) {
        const matches = scoped.get(parent)?.get(token) || [];
        return matches.length === 1 ? matches[0] : undefined;
      }
      const relative = normalizeRelative(`${parent}/${token}`);
      const candidates = token.startsWith('./') || token.startsWith('../') ? [relative] : [relative, normalizeRelative(token)];
      const matches = [...new Set(candidates.filter(acceptable))];
      return matches.length === 1 ? matches[0] : undefined;
    }
    let offset = 0, fence = '';
    for (const [lineNumber, line] of lines.entries()) {
      const marker = /^\s{0,3}(`{3,}|~{3,})/.exec(line)?.[1];
      if (marker && (!fence || (marker[0] === fence[0] && marker.length >= fence.length))) {
        fence = fence ? '' : marker; offset += line.length + 1; continue;
      }
      const moduleOperands = [];
      const isModuleOperand = token => moduleOperands.some(operand => token.offset >= operand.offset && token.offset < operand.offset + operand.raw.length);
      for (const candidate of lineReferences(line, offset, !!fence, referenceLabels)) {
        if (candidate.command || candidate.code) {
          const operand = pythonModuleInvocation(candidate.value, candidate.offset);
          if (operand) {
            moduleOperands.push(operand);
            const target = blockedCommands.has(lineNumber) ? undefined : resolveModule(operand);
            if (target) yield { path: target, offset: operand.offset, raw: operand.raw };
          }
        }
        if (candidate.command || isModuleOperand(candidate)) continue;
        const path = resolve(candidate);
        if (path) { yield { path, offset: candidate.offset, raw: candidate.raw }; continue; }
        if (!candidate.code && !candidate.firstWordFallback) continue;
        const tokens = words(candidate.value, candidate.offset, true);
        const first = tokens.next().value;
        if (!first) continue;
        if (candidate.firstWordFallback) {
          const title = candidate.value.slice(first.offset - candidate.offset + first.raw.length).trim();
          if (!/^(?:"[^"]*"|'[^']*'|\([^)]*\))$/.test(title)) continue;
        } else {
          const command = first.value.replace(/\.exe$/i, '').split(/[\\/]/).at(-1);
          const firstTarget = resolve(first);
          if (!interpreterLanguage(command) && !/^(?:uv|npx|npm|pnpm|yarn|poetry|pipenv|exec|source|echo|cat|call|env)$/.test(command) && !scripts.has(firstTarget)) continue;
        }
        for (const word of (function* () { yield first; yield* tokens; })()) {
          if (isModuleOperand(word)) continue;
          if (candidate.link) word.link = true;
          const target = resolve(word);
          if (target) yield { path: target, offset: word.offset, raw: word.raw };
          if (candidate.firstWordFallback) break;
        }
      }
      offset += line.length + 1;
    }
  };
}
