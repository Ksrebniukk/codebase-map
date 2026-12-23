import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { buildGraph, adjacency, reverseAdjacency, findNode } from '../src/domain/graph.js';
import { findCycles } from '../src/domain/cycles.js';

const files = [
  { id: 'src/a.js', source: "import { b } from './b.js';\nimport fs from 'node:fs';\nexport const a = 1;" },
  { id: 'src/b.js', source: "import { c } from './sub/c.js';\nexport const b = 2;" },
  { id: 'src/sub/c.js', source: 'export const c = 3;' },
  { id: 'src/orphan.js', source: 'export const orphan = true;' },
];

describe('buildGraph', () => {
  test('будує вузли та ребра', () => {
    const graph = buildGraph(files);
    assert.equal(graph.nodes.length, 4);
    assert.deepEqual(graph.edges.map((edge) => `${edge.from}->${edge.to}`), [
      'src/a.js->src/b.js',
      'src/b.js->src/sub/c.js',
    ]);
  });

  test('збирає зовнішні пакети окремо від внутрішніх', () => {
    const graph = buildGraph(files);
    assert.deepEqual(graph.externals, [{ package: 'node:fs', usedBy: ['src/a.js'] }]);
  });

  test('результат не залежить від порядку вхідних файлів (Q2)', () => {
    const direct = buildGraph(files);
    const reversed = buildGraph([...files].reverse());
    assert.deepEqual(direct, reversed);
  });

  test('самоімпорт не створює петлю', () => {
    const graph = buildGraph([{ id: 'src/self.js', source: "import x from './self.js';" }]);
    assert.deepEqual(graph.edges, []);
  });

  test('нерозв\'язані імпорти фіксуються, а не ховаються', () => {
    const graph = buildGraph([{ id: 'src/a.js', source: "import x from './missing.js';" }]);
    assert.deepEqual(graph.unresolved, [{ from: 'src/a.js', specifier: './missing.js' }]);
  });

  test('списки суміжності прямий і обернений', () => {
    const graph = buildGraph(files);
    assert.deepEqual(adjacency(graph).get('src/a.js'), ['src/b.js']);
    assert.deepEqual(reverseAdjacency(graph).get('src/b.js'), ['src/a.js']);
    assert.deepEqual(reverseAdjacency(graph).get('src/a.js'), []);
  });

  test('findNode знаходить вузол або повертає null', () => {
    const graph = buildGraph(files);
    assert.equal(findNode(graph, 'src/a.js').id, 'src/a.js');
    assert.equal(findNode(graph, 'src/nope.js'), null);
  });
});

describe('findCycles', () => {
  const cycleOf = (map) => findCycles(new Map(Object.entries(map)));

  test('ациклічний граф не дає циклів', () => {
    assert.deepEqual(cycleOf({ a: ['b'], b: ['c'], c: [] }), []);
  });

  test('знаходить простий цикл із двох модулів', () => {
    assert.deepEqual(cycleOf({ a: ['b'], b: ['a'] }), [['a', 'b']]);
  });

  test('знаходить довгий цикл', () => {
    assert.deepEqual(cycleOf({ a: ['b'], b: ['c'], c: ['a'], d: [] }), [['a', 'b', 'c']]);
  });

  test('знаходить кілька незалежних циклів', () => {
    const cycles = cycleOf({ a: ['b'], b: ['a'], c: ['d'], d: ['c'], e: [] });
    assert.equal(cycles.length, 2);
    assert.deepEqual(cycles, [['a', 'b'], ['c', 'd']]);
  });

  test('петля на самому собі теж цикл', () => {
    assert.deepEqual(cycleOf({ a: ['a'] }), [['a']]);
  });

  test('глибокий ланцюг не переповнює стек (ітеративний Тар\'ян)', () => {
    const deep = {};
    const length = 20000;
    for (let i = 0; i < length; i += 1) deep[`n${i}`] = i === length - 1 ? [] : [`n${i + 1}`];
    assert.deepEqual(findCycles(new Map(Object.entries(deep))), []);
  });
});
