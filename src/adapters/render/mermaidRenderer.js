/**
 * Рендерер графа у Mermaid.
 *
 * Модулі групуються в підграфи за шарами, тому діаграма читається
 * як C4 рівня Components: видно і межі шарів, і стрілки між ними.
 * Порушення правил підсвічуються окремим стилем.
 */

export class MermaidRenderer {
  constructor({ maxNodes = 60 } = {}) {
    this.maxNodes = maxNodes;
  }

  render(graph, metrics, violations = []) {
    const kept = [...graph.nodes]
      .sort(
        (a, b) =>
          (metrics.get(b.id)?.importance ?? 0) - (metrics.get(a.id)?.importance ?? 0) ||
          a.id.localeCompare(b.id),
      )
      .slice(0, this.maxNodes);

    const keptIds = new Set(kept.map((node) => node.id));
    const alias = new Map(kept.map((node, index) => [node.id, `n${index}`]));

    const badEdges = new Set(
      violations.filter((item) => item.type === 'layer').map((item) => `${item.from}->${item.to}`),
    );

    const lines = ['flowchart LR'];
    const byLayer = new Map();

    for (const node of kept) {
      const layer = node.layer ?? 'без шару';
      if (!byLayer.has(layer)) byLayer.set(layer, []);
      byLayer.get(layer).push(node);
    }

    let groupIndex = 0;
    for (const [layer, nodes] of [...byLayer.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
      lines.push(`  subgraph g${groupIndex}["${layer}"]`);
      for (const node of nodes) {
        lines.push(`    ${alias.get(node.id)}["${shortLabel(node.id)}"]`);
      }
      lines.push('  end');
      groupIndex += 1;
    }

    const drawn = new Set();
    for (const edge of graph.edges) {
      if (!keptIds.has(edge.from) || !keptIds.has(edge.to)) continue;
      const key = `${edge.from}->${edge.to}`;
      if (drawn.has(key)) continue;
      drawn.add(key);
      const arrow = badEdges.has(key) ? '-. порушення .->' : '-->';
      lines.push(`  ${alias.get(edge.from)} ${arrow} ${alias.get(edge.to)}`);
    }

    if (graph.nodes.length > kept.length) {
      lines.push(`  %% показано ${kept.length} з ${graph.nodes.length} модулів за важливістю`);
    }

    return lines.join('\n');
  }
}

function shortLabel(moduleId) {
  const parts = moduleId.split('/');
  return parts.length <= 2 ? moduleId : parts.slice(-2).join('/');
}
