/**
 * Інтеграційні тести CLI: перевіряють контракт із CI —
 * код виходу, формат JSON і те, що команди не падають.
 */

import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, rm, cp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cli = path.join(projectRoot, 'bin', 'codemap.js');

/** Запускає CLI і повертає результат разом із кодом виходу. */
async function codemap(args, cwd = projectRoot) {
  try {
    const { stdout, stderr } = await run(process.execPath, [cli, ...args], { cwd });
    return { code: 0, stdout, stderr };
  } catch (error) {
    return { code: error.code ?? 1, stdout: error.stdout ?? '', stderr: error.stderr ?? '' };
  }
}

let brokenDir;

before(async () => {
  brokenDir = await mkdtemp(path.join(tmpdir(), 'codemap-'));
  await mkdir(path.join(brokenDir, 'src', 'domain'), { recursive: true });
  await mkdir(path.join(brokenDir, 'src', 'adapters'), { recursive: true });
  await writeFile(
    path.join(brokenDir, 'src', 'domain', 'thing.js'),
    "import { Writer } from '../adapters/writer.js';\nexport const thing = new Writer();\n",
  );
  await writeFile(
    path.join(brokenDir, 'src', 'adapters', 'writer.js'),
    'export class Writer {}\n',
  );
  await cp(path.join(projectRoot, 'codemap.config.json'), path.join(brokenDir, 'codemap.config.json'));
});

after(async () => {
  await rm(brokenDir, { recursive: true, force: true });
});

describe('codemap check', () => {
  test('на власному коді завершується кодом 0', async () => {
    const result = await codemap(['check', 'src']);
    assert.equal(result.code, 0);
    assert.match(result.stdout, /Порушень архітектурних правил не знайдено/);
  });

  test('на проєкті з порушенням завершується кодом 1 — придатно для CI', async () => {
    const result = await codemap(['check', 'src'], brokenDir);
    assert.equal(result.code, 1);
    assert.match(result.stdout, /не має права залежати/);
  });

  test('--json дає машинний формат', async () => {
    const result = await codemap(['check', 'src', '--json'], brokenDir);
    const payload = JSON.parse(result.stdout);

    assert.equal(payload.ok, false);
    assert.ok(Array.isArray(payload.violations));
    assert.ok(payload.violations.some((item) => item.type === 'layer'));
  });
});

describe('codemap map', () => {
  test('друкує карту репозиторію', async () => {
    const result = await codemap(['map', 'src']);
    assert.equal(result.code, 0);
    assert.match(result.stdout, /# Карта репозиторію/);
  });

  test('менший бюджет дає коротший текст', async () => {
    const small = await codemap(['map', 'src', '--budget', '200']);
    const large = await codemap(['map', 'src', '--budget', '3000']);
    assert.ok(small.stdout.length < large.stdout.length);
  });
});

describe('codemap graph', () => {
  test('друкує діаграму Mermaid із підграфами шарів', async () => {
    const result = await codemap(['graph', 'src']);
    assert.equal(result.code, 0);
    assert.match(result.stdout, /^flowchart LR/m);
    assert.match(result.stdout, /subgraph g\d+\["domain"\]/);
  });
});

describe('довідка та помилки', () => {
  test('без аргументів показує довідку', async () => {
    const result = await codemap([]);
    assert.equal(result.code, 0);
    assert.match(result.stdout, /Використання:/);
  });

  test('невідома команда завершується кодом 2', async () => {
    const result = await codemap(['fly', 'src']);
    assert.equal(result.code, 2);
    assert.match(result.stderr, /Невідома команда/);
  });
});
