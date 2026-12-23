import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { normalizeId, isExternal, packageName, resolveSpecifier } from '../src/domain/moduleId.js';

const known = new Set(['src/a/b.js', 'src/a/index.js', 'src/c.js']);

describe('moduleId', () => {
  test('нормалізує розділювачі та "./"', () => {
    assert.equal(normalizeId('src\\a\\b.js'), 'src/a/b.js');
    assert.equal(normalizeId('./src/a.js'), 'src/a.js');
  });

  test('відрізняє зовнішні залежності', () => {
    assert.equal(isExternal('node:fs'), true);
    assert.equal(isExternal('express'), true);
    assert.equal(isExternal('./local.js'), false);
  });

  test('виділяє ім\'я пакета', () => {
    assert.equal(packageName('node:fs/promises'), 'node:fs');
    assert.equal(packageName('@scope/pkg/sub'), '@scope/pkg');
    assert.equal(packageName('lodash/merge'), 'lodash');
  });

  test('розв\'язує відносний шлях із розширенням і без', () => {
    assert.deepEqual(resolveSpecifier('src/a/c.js', './b.js', known), { kind: 'internal', id: 'src/a/b.js' });
    assert.deepEqual(resolveSpecifier('src/a/c.js', './b', known), { kind: 'internal', id: 'src/a/b.js' });
  });

  test('розв\'язує каталог через index', () => {
    assert.deepEqual(resolveSpecifier('src/c.js', './a', known), { kind: 'internal', id: 'src/a/index.js' });
  });

  test('піднімається на рівень вище', () => {
    assert.deepEqual(resolveSpecifier('src/a/b.js', '../c.js', known), { kind: 'internal', id: 'src/c.js' });
  });

  test('невідомий шлях позначається як нерозв\'язаний, а не мовчки зникає', () => {
    assert.deepEqual(resolveSpecifier('src/c.js', './ghost.js', known), {
      kind: 'unresolved',
      specifier: './ghost.js',
    });
  });
});
