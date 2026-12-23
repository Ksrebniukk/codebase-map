/**
 * Метрики модулів.
 *
 * fanIn  — скільки модулів залежать від цього (наскільки він публічний)
 * fanOut — від скількох залежить він сам (наскільки він знає про світ)
 * instability = fanOut / (fanIn + fanOut), метрика Мартіна: 0 — стабільний
 *               модуль, від якого залежать інші; 1 — легко змінюваний листок
 * importance — PageRank на графі залежностей: вага "перетікає" до модулів,
 *               від яких залежать інші. Використовується для ранжування
 *               в описі репозиторію (ADR-0004).
 */

import { reverseAdjacency } from './graph.js';

const DAMPING = 0.85;
const ITERATIONS = 40;

/**
 * @param {object} graph
 * @returns {Map<string, {fanIn:number, fanOut:number, instability:number, importance:number}>}
 */
export function computeMetrics(graph) {
  const incoming = reverseAdjacency(graph);
  const count = graph.nodes.length;
  const result = new Map();

  if (count === 0) return result;

  const importance = pageRank(graph, incoming, count);

  for (const node of graph.nodes) {
    const fanOut = node.imports.length;
    const fanIn = (incoming.get(node.id) ?? []).length;
    const total = fanIn + fanOut;

    result.set(node.id, {
      fanIn,
      fanOut,
      instability: total === 0 ? 0 : round(fanOut / total),
      importance: round(importance.get(node.id) ?? 0, 6),
    });
  }

  return result;
}

function pageRank(graph, incoming, count) {
  let ranks = new Map(graph.nodes.map((node) => [node.id, 1 / count]));
  const outDegree = new Map(graph.nodes.map((node) => [node.id, node.imports.length]));

  for (let iteration = 0; iteration < ITERATIONS; iteration += 1) {
    const next = new Map();
    let danglingMass = 0;

    for (const node of graph.nodes) {
      if (outDegree.get(node.id) === 0) danglingMass += ranks.get(node.id);
    }

    for (const node of graph.nodes) {
      let inflow = 0;
      for (const source of incoming.get(node.id) ?? []) {
        const degree = outDegree.get(source) ?? 0;
        if (degree > 0) inflow += ranks.get(source) / degree;
      }
      const base = (1 - DAMPING) / count + (DAMPING * danglingMass) / count;
      next.set(node.id, base + DAMPING * inflow);
    }

    ranks = next;
  }

  return ranks;
}

function round(value, digits = 4) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

/** Зведення по графу — те, що показує CLI одним рядком. */
export function summarize(graph, metrics, cycles) {
  const edges = graph.edges.length;
  const nodes = graph.nodes.length;
  const values = [...metrics.values()];

  return {
    modules: nodes,
    dependencies: edges,
    externalPackages: graph.externals.length,
    unresolved: graph.unresolved.length,
    cycles: cycles.length,
    averageFanOut: nodes === 0 ? 0 : round(values.reduce((sum, m) => sum + m.fanOut, 0) / nodes, 2),
    maxFanOut: values.reduce((max, m) => Math.max(max, m.fanOut), 0),
    orphans: values.filter((m) => m.fanIn === 0 && m.fanOut === 0).length,
  };
}
