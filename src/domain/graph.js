/**
 * Побудова графа залежностей (ADR-0001).
 *
 * Граф — єдина модель, з якої виводиться все інше: метрики, цикли,
 * перевірка правил, діаграма, опис для агента. Чиста функція від
 * списку файлів: той самий вхід завжди дає той самий вихід (Q2).
 */

import { normalizeId, resolveSpecifier } from './moduleId.js';
import { parseImports, parseExports } from './importParser.js';

/**
 * @param {Array<{id: string, source: string}>} files
 * @returns {{nodes: Array, edges: Array, externals: Array, unresolved: Array}}
 */
export function buildGraph(files) {
  const normalized = files
    .map((file) => ({ id: normalizeId(file.id), source: file.source }))
    .sort((a, b) => a.id.localeCompare(b.id));

  const knownIds = new Set(normalized.map((file) => file.id));
  const nodes = [];
  const edges = [];
  const externalUsage = new Map();
  const unresolved = [];

  for (const file of normalized) {
    const imports = parseImports(file.source);
    const internalTargets = new Set();
    const externalPackages = new Set();

    for (const entry of imports) {
      const resolved = resolveSpecifier(file.id, entry.specifier, knownIds);

      if (resolved.kind === 'internal') {
        if (resolved.id === file.id) continue; // самоімпорт ігноруємо
        internalTargets.add(resolved.id);
        edges.push({ from: file.id, to: resolved.id, kind: entry.kind });
        continue;
      }

      if (resolved.kind === 'external') {
        externalPackages.add(resolved.package);
        const users = externalUsage.get(resolved.package) ?? new Set();
        users.add(file.id);
        externalUsage.set(resolved.package, users);
        continue;
      }

      unresolved.push({ from: file.id, specifier: resolved.specifier });
    }

    nodes.push({
      id: file.id,
      layer: null,
      lines: file.source.split('\n').length,
      exports: parseExports(file.source),
      imports: [...internalTargets].sort((a, b) => a.localeCompare(b)),
      externals: [...externalPackages].sort((a, b) => a.localeCompare(b)),
    });
  }

  edges.sort((a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to));
  unresolved.sort((a, b) => a.from.localeCompare(b.from) || a.specifier.localeCompare(b.specifier));

  const externals = [...externalUsage.entries()]
    .map(([name, users]) => ({ package: name, usedBy: [...users].sort((a, b) => a.localeCompare(b)) }))
    .sort((a, b) => b.usedBy.length - a.usedBy.length || a.package.localeCompare(b.package));

  return { nodes, edges, externals, unresolved };
}

/** Список суміжності: модуль -> що він імпортує. */
export function adjacency(graph) {
  const result = new Map();
  for (const node of graph.nodes) result.set(node.id, [...node.imports]);
  return result;
}

/** Обернений список: модуль -> хто його імпортує. */
export function reverseAdjacency(graph) {
  const result = new Map();
  for (const node of graph.nodes) result.set(node.id, []);
  for (const edge of graph.edges) {
    if (!result.has(edge.to)) result.set(edge.to, []);
    result.get(edge.to).push(edge.from);
  }
  for (const [, list] of result) list.sort((a, b) => a.localeCompare(b));
  return result;
}

export function findNode(graph, id) {
  return graph.nodes.find((node) => node.id === id) ?? null;
}
