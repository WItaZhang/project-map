import { parseGitHubURL } from './github.js';

export function formatRoute(source, node = '') {
  if (source?.type !== 'github' || !/^[a-f0-9]{40}$/i.test(source.commit || '')) return '';
  const { owner, repo } = parseGitHubURL(`${source.owner}/${source.repo}`);
  const params = new URLSearchParams({ branch: source.branch || 'main', commit: source.commit });
  if (node) params.set('node', node);
  return `#github/${owner}/${repo}?${params}`;
}

export function parseRoute(hash) {
  if (typeof hash !== 'string' || hash.length > 8000 || !hash.startsWith('#github/')) return null;
  try {
    const [identity, query = ''] = hash.slice(8).split('?');
    const { owner, repo } = parseGitHubURL(decodeURIComponent(identity));
    const params = new URLSearchParams(query);
    const commit = params.get('commit') || undefined;
    const branch = params.get('branch') || undefined;
    const node = params.get('node') || undefined;
    if (commit && !/^[a-f0-9]{40}$/i.test(commit)) return null;
    if (node && (node.length > 4096 || /[\x00-\x1f]/.test(node))) return null;
    if (branch && (branch.length > 1024 || /[\x00-\x20\x7f]/.test(branch))) return null;
    return { owner, repo, branch, commit, node };
  } catch { return null; }
}

export function exportGraph(project) {
  return { schemaVersion: 1, meta: project.meta, nodes: project.nodes, edges: project.edges };
}
