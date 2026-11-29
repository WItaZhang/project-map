import test from 'node:test';
import assert from 'node:assert/strict';
import { runAnalysis } from '../src/analysis.ts';
import { build } from 'esbuild';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
let directory,workerFile;
test.before(async()=>{directory=await mkdtemp(join(tmpdir(),'project-map-worker-'));workerFile=join(directory,'worker.cjs');await build({entryPoints:['src/analyzer-worker.ts'],outfile:workerFile,bundle:true,platform:'node',target:'node22',format:'cjs'});});
test.after(async()=>{if(directory)await rm(directory,{recursive:true,force:true});});
test('real isolated worker parses tools and redacts host configuration before returning',async()=>{
 const files=[{path:'src/server.py',text:'from mcp.server.fastmcp import FastMCP\nmcp=FastMCP("demo")\n@mcp.tool()\ndef read_report():\n    return "hello"\n'},{path:'.mcp.json',text:JSON.stringify({mcpServers:{local:{command:'python',args:['src/server.py'],env:{API_KEY:'PRIVATE_SENTINEL_123'}}}})}];
 const output=await runAnalysis(files,'Workspace',new AbortController().signal,()=>{},workerFile);
 assert.ok(output.nodes.some(n=>n.name==='read_report'));
 assert.ok(!JSON.stringify(output).includes('PRIVATE_SENTINEL_123'));
 assert.ok(output.meta.redactedPaths.includes('.mcp.json'));
});
test('aborted work rejects as cancellation and cannot return a snapshot',async()=>{
 const controller=new AbortController();controller.abort();
 await assert.rejects(runAnalysis([{path:'a.py',text:'pass'}],'Workspace',controller.signal,()=>{},workerFile),{name:'AbortError'});
});
test('missing worker file rejects instead of leaving an unresolved scan',async()=>{
 await assert.rejects(runAnalysis([{path:'a.py',text:'pass'}],'Workspace',new AbortController().signal,()=>{},join(directory,'missing.cjs')));
});
