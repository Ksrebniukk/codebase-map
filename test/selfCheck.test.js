/**
 * Самоперевірка: інструмент аналізує власний вихідний код.
 *
 * Це головний тест проєкту. Він перевіряє не функцію, а твердження
 * з документації: "домен не знає про адаптери, залежності спрямовані
 * всередину". Якщо хтось порушить це завтра, тест упаде сьогоднішнім
 * правилом, а не чиєюсь пам'яттю про домовленість.
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildContainer } from '../src/config/container.js';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const config = JSON.parse(await readFile(path.join(projectRoot, 'codemap.config.json'), 'utf8'));
const container = buildContainer({ baseDir: projectRoot });
const result = await container.checkArchitectureUseCase.execute('src', config);

describe('самоперевірка архітектури', () => {
  test('власний код не порушує власних правил', () => {
    assert.deepEqual(
      result.errors.map((item) => item.message),
      [],
      'аналізатор знайшов порушення у власному коді',
    );
    assert.equal(result.ok, true);
  });

  test('циклічних залежностей немає', () => {
    assert.deepEqual(result.cycles, []);
  });

  test('домен не залежить ні від app, ні від adapters, ні від config', () => {
    const layerOf = new Map(result.graph.nodes.map((node) => [node.id, node.layer]));
    const leaks = result.graph.edges.filter(
      (edge) => layerOf.get(edge.from) === 'domain' && layerOf.get(edge.to) !== 'domain',
    );
    assert.deepEqual(leaks, []);
  });

  test('усі модулі потрапили в якийсь шар', () => {
    const homeless = result.graph.nodes.filter((node) => node.layer === null).map((node) => node.id);
    assert.deepEqual(homeless, []);
  });

  test('немає нерозв\'язаних внутрішніх імпортів', () => {
    assert.deepEqual(result.graph.unresolved, []);
  });

  test('composition root — єдиний модуль, що знає про все одразу', () => {
    const layerOf = new Map(result.graph.nodes.map((node) => [node.id, node.layer]));
    const touchingAdapters = [
      ...new Set(
        result.graph.edges
          .filter((edge) => layerOf.get(edge.to) === 'adapters')
          .map((edge) => edge.from),
      ),
    ];
    assert.deepEqual(touchingAdapters, ['src/config/container.js']);
  });

  test('зовнішніх залежностей мінімум: тільки стандартна бібліотека Node', () => {
    const nonStandard = result.graph.externals.filter((item) => !item.package.startsWith('node:'));
    assert.deepEqual(nonStandard, []);
  });
});
