import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { patternToRegExp, validateConfig, assignLayers, checkRules } from '../src/domain/rules.js';
import { buildGraph, adjacency } from '../src/domain/graph.js';
import { computeMetrics } from '../src/domain/metrics.js';
import { findCycles } from '../src/domain/cycles.js';
import { ConfigValidationError } from '../src/domain/errors.js';
import { brokenProject, fixedProject, fixtureConfig } from '../examples/fixture.js';

const analyse = (project, config = fixtureConfig) => {
  const files = Object.entries(project).map(([id, source]) => ({ id, source }));
  const graph = assignLayers(buildGraph(files), config);
  const cycles = findCycles(adjacency(graph));
  const metrics = computeMetrics(graph);
  return { violations: checkRules(graph, metrics, cycles, config), graph, metrics, cycles };
};

describe('patternToRegExp', () => {
  test('** перетинає межі каталогів', () => {
    assert.ok(patternToRegExp('src/domain/**').test('src/domain/a.js'));
    assert.ok(patternToRegExp('src/domain/**').test('src/domain/deep/a.js'));
    assert.ok(!patternToRegExp('src/domain/**').test('src/app/a.js'));
  });

  test('одинарна зірочка не перетинає межі каталогів', () => {
    assert.ok(patternToRegExp('src/*.js').test('src/a.js'));
    assert.ok(!patternToRegExp('src/*.js').test('src/deep/a.js'));
  });

  test('крапка в шаблоні не є будь-яким символом', () => {
    assert.ok(!patternToRegExp('src/*.js').test('src/axjs'));
  });
});

describe('validateConfig', () => {
  test('коректна конфігурація проходить', () => {
    assert.doesNotThrow(() => validateConfig(fixtureConfig));
  });

  test('невідомий шар у allow відловлюється', () => {
    assert.throws(
      () => validateConfig({ layers: [{ name: 'a', match: 'a/**' }], allow: { a: ['ghost'] } }),
      (error) => error instanceof ConfigValidationError,
    );
  });

  test('дубль назви шару відловлюється', () => {
    assert.throws(
      () =>
        validateConfig({
          layers: [
            { name: 'a', match: 'a/**' },
            { name: 'a', match: 'b/**' },
          ],
        }),
      (error) => error.code === 'CONFIG_INVALID',
    );
  });

  test('порожній список шарів відхиляється', () => {
    assert.throws(() => validateConfig({ layers: [] }), (error) => error.code === 'CONFIG_INVALID');
  });
});

describe('assignLayers', () => {
  test('кожен модуль отримує шар за шаблоном', () => {
    const { graph } = analyse(fixedProject);
    const layers = Object.fromEntries(graph.nodes.map((node) => [node.id, node.layer]));
    assert.equal(layers['src/domain/order.js'], 'domain');
    assert.equal(layers['src/adapters/formatter.js'], 'adapters');
    assert.equal(layers['src/app/checkout.js'], 'app');
  });

  test('модуль поза шаблонами лишається без шару', () => {
    const { graph } = analyse({ 'tools/script.js': 'export const x = 1;' });
    assert.equal(graph.nodes[0].layer, null);
  });
});

describe('checkRules', () => {
  test('знаходить рівно два дефекти навчального проєкту', () => {
    const { violations } = analyse(brokenProject);
    const errors = violations.filter((item) => item.severity === 'error');

    assert.equal(errors.length, 2);
    assert.ok(errors.some((item) => item.type === 'layer' && item.from === 'src/domain/order.js'));
    assert.ok(errors.some((item) => item.type === 'cycle'));
  });

  test('виправлений проєкт порушень не має', () => {
    const { violations } = analyse(fixedProject);
    assert.deepEqual(violations.filter((item) => item.severity === 'error'), []);
  });

  test('дозволена залежність не позначається порушенням', () => {
    const { violations } = analyse(fixedProject);
    assert.ok(!violations.some((item) => item.from === 'src/app/checkout.js'));
  });

  test('шар із порожнім allow не може залежати ні від кого', () => {
    const project = {
      'src/ports/index.js': "import { Money } from '../domain/money.js';",
      'src/domain/money.js': 'export class Money {}',
    };
    const { violations } = analyse(project);
    assert.ok(violations.some((item) => item.type === 'layer' && item.from === 'src/ports/index.js'));
  });

  test('перевищення maxFanOut дає попередження, а не помилку', () => {
    const project = { 'src/app/hub.js': '', 'src/app/leaf.js': 'export const leaf = 1;' };
    project['src/app/hub.js'] = Array.from(
      { length: 3 },
      (_, index) => `import x${index} from './leaf${index}.js';`,
    ).join('\n');
    for (let index = 0; index < 3; index += 1) project[`src/app/leaf${index}.js`] = 'export const x = 1;';

    const { violations } = analyse(project, { ...fixtureConfig, maxFanOut: 2 });
    const warning = violations.find((item) => item.type === 'fan-out');
    assert.ok(warning);
    assert.equal(warning.severity, 'warning');
  });

  test('forbidCycles: false вимикає перевірку циклів', () => {
    const { violations } = analyse(brokenProject, { ...fixtureConfig, forbidCycles: false });
    assert.ok(!violations.some((item) => item.type === 'cycle'));
  });

  test('нерозв\'язаний імпорт стає попередженням', () => {
    const { violations } = analyse({ 'src/app/a.js': "import x from './ghost.js';" });
    assert.ok(violations.some((item) => item.type === 'unresolved' && item.severity === 'warning'));
  });
});
