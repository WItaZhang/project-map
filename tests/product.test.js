import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeProject } from '../src/analyze.js';
import { importFolder, importZip, LIMITS } from '../src/importer.js';
import { zipSync, strToU8 } from 'fflate';

const file = (path, text) => ({ path, text });
const named = (p, kind, name) => p.nodes.find(n => n.kind === kind && n.name === name);

test('valid TypeScript without JSX and CommonJS returns retain their tool registrations', () => {
  const p = analyzeProject([
    file('generic.ts', 'const identity = <T = any>(x: T) => x;\nserver.registerTool("generic", {}, () => 1);'),
    file('assertion.ts', 'const resource = <Resource>{ uri: "x" };\nserver.registerTool("assertion", {}, () => 1);'),
    file('cli.cjs', 'if (!process.env.RUN) return;\nserver.registerTool("cli", {}, () => 1);'),
    file('view.tsx', 'const view = <div/>;\nserver.registerTool("view", {}, () => 1);'),
  ]);
  assert.equal(p.meta.stats.parseErrors, 0);
  for (const name of ['generic', 'assertion', 'cli', 'view']) assert.ok(named(p, 'tool', name));
});

test('nested registrations are discovered without binding a shadowed receiver to an outer server', () => {
  const p = analyzeProject([file('server.ts', `import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
const server = new McpServer({name: 'outer', version: '1'});
function register(server: McpServer) {
  server.registerTool('nested', {description: 'Nested tool.'}, async () => ({}));
}
function safe() { server.registerTool('closed-over', {}, () => 1); }
function dynamic(server: McpServer) { server.registerTool(getName(), {}, () => 1); }
`)]);
  assert.equal(named(p, 'tool', 'nested').source.line, 4);
  assert.equal(named(p, 'tool', 'nested').description, 'Nested tool.');
  assert.ok(named(p, 'tool', 'closed-over'));
  assert.equal(p.nodes.filter(n => n.kind === 'tool').length, 2);
  assert.ok(!p.edges.some(e => e.type === 'registers' && e.to === named(p, 'tool', 'nested').id));
});

test('Python SDK decorator aliases, overrides and nested tools retain exact evidence', () => {
  const p = analyzeProject([file('tools.py', `from agents import function_tool as exposed
from langchain_core.tools import tool
from claude_agent_sdk import tool as claude_tool
@exposed(name_override="weather", description_override="Weather report.")
def get_weather(city: str):
    return city
@tool("search")
def find(query: str):
    """Search the catalog."""
    return query
@claude_tool("greet", "Say hello.", {"name": str})
async def greeting(args):
    return args
def create_server():
    @server.tool()
    def nested():
        """Nested metadata."""
        pass
@unrelated
def ordinary(): pass
`)]);
  assert.equal(named(p, 'tool', 'weather').description, 'Weather report.');
  assert.equal(named(p, 'tool', 'weather').source.line, 5);
  assert.equal(named(p, 'tool', 'search').description, 'Search the catalog.');
  assert.equal(named(p, 'tool', 'greet').description, 'Say hello.');
  assert.ok(named(p, 'tool', 'nested'));
  assert.equal(p.nodes.filter(n => n.kind === 'tool').length, 4);
});

test('Claude SDK inline tools carry registration evidence and a source server identity', () => {
  const p = analyzeProject([file('sdk.ts', `import { createSdkMcpServer, tool as sdkTool } from '@anthropic-ai/claude-agent-sdk';
const server = createSdkMcpServer({name: 'catalog', tools: [
  sdkTool('lookup', 'Find an item.', {}, async () => ({}))
]});
`)]);
  const tool = named(p, 'tool', 'lookup'), server = named(p, 'mcp', 'catalog');
  assert.equal(tool.description, 'Find an item.');
  assert.equal(tool.source.line, 3);
  assert.ok(server);
  assert.ok(p.edges.some(e => e.from === server.id && e.to === tool.id && e.type === 'registers' && e.evidence.line === 3));
});

test('plugin agents, commands, instructions, hooks and local Skill resources form an evidence graph', () => {
  const p = analyzeProject([
    file('plugins/review/.claude-plugin/plugin.json', '{"name":"review","description":"Review tools."}'),
    file('plugins/review/agents/reviewer.md', '---\nname: reviewer\ndescription: Review code.\n---\nUse `/check`.'),
    file('plugins/review/commands/check.md', '---\ndescription: Check a change.\n---\nRead `../skills/check/SKILL.md`.'),
    file('plugins/review/skills/check/SKILL.md', '---\nname: check\n---\nRun `scripts/check.py`. Read [guide](references/guide.md).'),
    file('plugins/review/skills/check/scripts/check.py', 'print("check")'),
    file('plugins/review/skills/check/references/guide.md', '# Guide\nReview carefully.'),
    file('plugins/review/hooks/hooks.json', '{"hooks":{"SessionStart":[{"hooks":[{"type":"command","command":"echo ready"}]}]}}'),
    file('CLAUDE.md', 'Read `plugins/review/skills/check/SKILL.md`.'),
    file('AGENTS.md', '# Instructions\nFollow CLAUDE.md.'),
  ]);
  const plugin = named(p, 'plugin', 'review'), skill = named(p, 'skill', 'check');
  assert.ok(plugin);
  assert.ok(named(p, 'agent', 'reviewer'));
  assert.ok(named(p, 'command', 'check'));
  assert.equal(p.nodes.filter(n => n.kind === 'instruction').length, 2);
  assert.ok(p.nodes.some(n => n.kind === 'hook'));
  assert.ok(p.edges.some(e => e.from === plugin.id && e.to === skill.id && e.type === 'contains'));
  for (const path of ['plugins/review/skills/check/scripts/check.py', 'plugins/review/skills/check/references/guide.md']) {
    const target = p.nodes.find(n => n.source.path === path);
    assert.ok(target, path);
    assert.ok(p.edges.some(e => e.from === skill.id && e.to === target.id && e.basis === 'text-reference' && e.evidence.line === 4), path);
  }
  const ids = new Set(p.nodes.map(n => n.id));
  assert.ok(p.edges.every(e => ids.has(e.from) && ids.has(e.to) && e.evidence.path && e.evidence.line));
});

test('large folder import prioritizes agent metadata and never reads deferred modules', async () => {
  let reads = 0;
  const candidates = Array.from({ length: LIMITS.files + 10 }, (_, i) => ({
    name: `${i}.py`, webkitRelativePath: `repo/src/${i}.py`, size: 3,
    arrayBuffer: async () => { reads++; return strToU8('x=1').buffer; },
  }));
  candidates.push({ name: 'SKILL.md', webkitRelativePath: 'repo/skills/important/SKILL.md', size: 9, arrayBuffer: async () => strToU8('# Important').buffer });
  const p = await importFolder(candidates, { allowPartial: true });
  assert.equal(p.files.length, LIMITS.files);
  assert.ok(p.files.some(f => f.path === 'skills/important/SKILL.md'));
  assert.equal(reads, LIMITS.files - 1);
  assert.equal(p.stats.partial, true);
  assert.equal(p.stats.deferredFiles, 11);
  assert.equal(p.stats.deferredPaths.length, 11);
});

test('bounded ZIP import keeps metadata and reports omissions before expansion', () => {
  const entries = Object.fromEntries(Array.from({ length: LIMITS.files + 1 }, (_, i) => [`repo/src/${i}.py`, strToU8('x=1')]));
  entries['repo/AGENTS.md'] = strToU8('# Project instructions');
  const p = importZip(zipSync(entries), { allowPartial: true });
  assert.equal(p.files.length, LIMITS.files);
  assert.ok(p.files.some(f => f.path === 'AGENTS.md'));
  assert.equal(p.stats.partial, true);
  assert.equal(p.stats.deferredFiles, 2);
});
