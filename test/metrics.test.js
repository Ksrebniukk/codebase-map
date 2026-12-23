import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { buildGraph } from '../src/domain/graph.js';
import { computeMetrics, summarize } from '../src/domain/metrics.js';
import { findCycles } from '../src/domain/cycles.js';
import { adjacency } from '../src/domain/graph.js';

const files = [
  { id: 'src/core.js', source: 'export const core = 1;' },
  { id: 'src/a.js', source: "import { core } from './core.js';" },
  { id: 'src/b.js', source: "import { core } from './core.js';" },
  { id: 'src/c.js', source: "import { core } from './core.js';\nimport './a.js';" },
  { id: 'src/lonely.js', source: 'export const lonely = true;' },
];

const graph = buildGraph(files);
const metrics = computeMetrics(graph);

describe('метрики', () => {
  test('fan-in рахує залежних, fan-out — залежності', () => {
    assert.equal(metrics.get('src/core.js').fanIn, 3);
    assert.equal(metrics.get('src/core.js').fanOut, 0);
    assert.equal(metrics.get('src/c.js').fanOut, 2);
    assert.equal(metrics.get('src/c.js').fanIn, 0);
  });

  test('нестабільність: 0 для ядра, 1 для листка-споживача', () => {
    assert.equal(metrics.get('src/core.js').instability, 0);
    assert.equal(metrics.get('src/c.js').instability, 1);
    assert.equal(metrics.get('src/a.js').instability, 0.5);
  });

  test('ізольований модуль має нульову нестабільність, а не ділення на нуль', () => {
    assert.equal(metrics.get('src/lonely.js').instability, 0);
  });

  test('важливість вища у модуля, від якого залежать інші', () => {
    const core = metrics.get('src/core.js').importance;
    const consumer = metrics.get('src/c.js').importance;
    assert.ok(core > consumer, `очікували ${core} > ${consumer}`);
  });

  test('сума важливостей близька до одиниці (PageRank нормований)', () => {
    const total = [...metrics.values()].reduce((sum, metric) => sum + metric.importance, 0);
    assert.ok(Math.abs(total - 1) < 0.01, `сума ${total}`);
  });

  test('порожній граф не ламає обчислення', () => {
    assert.equal(computeMetrics(buildGraph([])).size, 0);
  });

  test('зведення збирає показники по графу', () => {
    const cycles = findCycles(adjacency(graph));
    const summary = summarize(graph, metrics, cycles);

    assert.equal(summary.modules, 5);
    assert.equal(summary.dependencies, 4);
    assert.equal(summary.cycles, 0);
    assert.equal(summary.maxFanOut, 2);
    assert.equal(summary.orphans, 1);
  });
});
