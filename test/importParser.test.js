import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { parseImports, parseExports, stripComments } from '../src/domain/importParser.js';

describe('stripComments', () => {
  test('прибирає рядкові та блокові коментарі', () => {
    const result = stripComments("const a = 1; // хвіст\n/* блок */ const b = 2;");
    assert.ok(!result.includes('хвіст'));
    assert.ok(!result.includes('блок'));
    assert.ok(result.includes('const a = 1;'));
    assert.ok(result.includes('const b = 2;'));
  });

  test('не чіпає вміст рядків', () => {
    const source = "const url = 'http://example.com/a//b';";
    assert.equal(stripComments(source), source);
  });

  test('зберігає довжину тексту, щоб не зсувались позиції', () => {
    const source = 'const a = 1; // коментар\nconst b = 2;';
    assert.equal(stripComments(source).length, source.length);
  });
});

describe('parseImports', () => {
  const source = `
import alpha from './alpha.js';
import { beta, gamma } from '../beta';
import './side-effect.css';
export { delta } from './delta.js';
const lazy = await import('./epsilon.js');
const fs = require('node:fs');
`;

  test('знаходить усі форми імпорту', () => {
    const specifiers = parseImports(source).map((entry) => entry.specifier);
    assert.deepEqual(specifiers, [
      '../beta',
      './alpha.js',
      './delta.js',
      './epsilon.js',
      './side-effect.css',
      'node:fs',
    ]);
  });

  test('розрізняє вид імпорту', () => {
    const kinds = Object.fromEntries(parseImports(source).map((entry) => [entry.specifier, entry.kind]));
    assert.equal(kinds['./alpha.js'], 'static');
    assert.equal(kinds['./delta.js'], 'reexport');
    assert.equal(kinds['./epsilon.js'], 'dynamic');
    assert.equal(kinds['node:fs'], 'require');
    assert.equal(kinds['./side-effect.css'], 'bare');
  });

  test('ігнорує імпорти, закоментовані геть', () => {
    const specifiers = parseImports("// import x from './ghost.js'\nimport y from './real.js';").map(
      (entry) => entry.specifier,
    );
    assert.deepEqual(specifiers, ['./real.js']);
  });

  test('не дублює той самий специфікатор', () => {
    const specifiers = parseImports("import a from './x.js';\nimport { b } from './x.js';").map(
      (entry) => entry.specifier,
    );
    assert.deepEqual(specifiers, ['./x.js']);
  });

  test('порожній модуль не має імпортів', () => {
    assert.deepEqual(parseImports(''), []);
  });

  test('відома межа лексичного розбору (ADR-0002): рядок із кодом', () => {
    // Специфікатор у рядковому літералі виглядає як справжній імпорт.
    // Це свідомо прийнята ціна відмови від повного AST.
    const specifiers = parseImports(`const sample = "import x from './ghost.js'";`).map(
      (entry) => entry.specifier,
    );
    assert.deepEqual(specifiers, ['./ghost.js'], 'межу зафіксовано тестом, а не забуто');
  });
});

describe('parseExports', () => {
  test('знаходить оголошення, списки та default', () => {
    const names = parseExports(`
export function hello() {}
export const value = 1;
export class Thing {}
export { hello as hi, value };
export default Thing;
`);
    assert.ok(names.includes('hello'));
    assert.ok(names.includes('value'));
    assert.ok(names.includes('Thing'));
    assert.ok(names.includes('hi'));
    assert.ok(names.includes('default'));
  });

  test('модуль без експортів дає порожній список', () => {
    assert.deepEqual(parseExports('const internal = 1;'), []);
  });
});
