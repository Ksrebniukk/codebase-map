/**
 * Рендерер опису репозиторію у Markdown.
 *
 * Готує три варіанти опису кожного модуля (ім'я, сигнатури, повний)
 * і складає фінальний текст із тих рівнів, які обрав розподільник
 * бюджету. Сам нічого не вирішує про бюджет — це задача домену.
 */

/** @implements {import('../../ports/index.js').RendererPort} */
export class MarkdownRenderer {
  moduleVariants(node, metric) {
    const stats = `fan-in ${metric.fanIn}, fan-out ${metric.fanOut}`;
    const exportsLine = node.exports.length > 0 ? node.exports.join(', ') : '—';
    const importsLine = node.imports.length > 0 ? node.imports.join(', ') : '—';
    const externalsLine = node.externals.length > 0 ? node.externals.join(', ') : '—';

    return {
      name: `- ${node.id}\n`,
      signature: `- ${node.id} (${stats})\n  експортує: ${exportsLine}\n`,
      full:
        `- ${node.id} (${stats}, ${node.lines} рядків)\n` +
        `  експортує: ${exportsLine}\n` +
        `  залежить від: ${importsLine}\n` +
        `  зовнішні: ${externalsLine}\n`,
    };
  }

  assemble(entries, { graph, metrics, summary, budget, usedTokens, omitted, variants }) {
    const lines = [];

    lines.push('# Карта репозиторію');
    lines.push('');
    lines.push(
      `Модулів: ${summary.modules} · залежностей: ${summary.dependencies} · ` +
        `зовнішніх пакетів: ${summary.externalPackages} · циклів: ${summary.cycles}`,
    );
    lines.push(`Бюджет: ${usedTokens}/${budget} токенів${omitted > 0 ? `, не вмістилось модулів: ${omitted}` : ''}`);
    lines.push('');

    const byLayer = new Map();
    for (const entry of entries) {
      const node = graph.nodes.find((candidate) => candidate.id === entry.id);
      const layer = node?.layer ?? 'без шару';
      if (!byLayer.has(layer)) byLayer.set(layer, []);
      byLayer.get(layer).push(entry);
    }

    for (const [layer, layerEntries] of [...byLayer.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
      lines.push(`## ${layer}`);
      lines.push('');
      for (const entry of layerEntries) {
        lines.push(variants.get(entry.id)[entry.detail].trimEnd());
      }
      lines.push('');
    }

    if (graph.externals.length > 0) {
      lines.push('## Зовнішні залежності');
      lines.push('');
      for (const external of graph.externals.slice(0, 15)) {
        lines.push(`- ${external.package} (використовують ${external.usedBy.length})`);
      }
      lines.push('');
    }

    const hubs = [...metrics.entries()]
      .sort((a, b) => b[1].importance - a[1].importance || a[0].localeCompare(b[0]))
      .slice(0, 5);

    lines.push('## Ключові модулі');
    lines.push('');
    for (const [id, metric] of hubs) {
      lines.push(`- ${id} — важливість ${metric.importance}, залежать ${metric.fanIn}`);
    }

    return `${lines.join('\n')}\n`;
  }
}
