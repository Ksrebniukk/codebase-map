import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { buildContainer } from '../src/config/container.js';
import { brokenProject, fixedProject, fixtureConfig } from '../examples/fixture.js';

describe('BuildGraphUseCase', () => {
  test('збирає граф, метрики, цикли і зведення за один виклик', async () => {
    const container = buildContainer({ files: fixedProject });
    const result = await container.buildGraphUseCase.execute('src', fixtureConfig);

    assert.equal(result.graph.nodes.length, 5);
    assert.equal(result.cycles.length, 0);
    assert.equal(result.summary.modules, 5);
    assert.ok(result.metrics.has('src/domain/money.js'));
  });

  test('некоректна конфігурація зупиняє сценарій до сканування', async () => {
    const container = buildContainer({ files: fixedProject });
    await assert.rejects(
      () => container.buildGraphUseCase.execute('src', { layers: [] }),
      (error) => error.code === 'CONFIG_INVALID',
    );
  });

  test('порожній каталог дає порожній граф, а не помилку', async () => {
    const container = buildContainer({ files: {} });
    const result = await container.buildGraphUseCase.execute('src', fixtureConfig);
    assert.equal(result.summary.modules, 0);
  });
});

describe('CheckArchitectureUseCase', () => {
  test('ok: false на проєкті з порушеннями', async () => {
    const container = buildContainer({ files: brokenProject });
    const result = await container.checkArchitectureUseCase.execute('src', fixtureConfig);

    assert.equal(result.ok, false);
    assert.equal(result.errors.length, 2);
  });

  test('ok: true після виправлення', async () => {
    const container = buildContainer({ files: fixedProject });
    const result = await container.checkArchitectureUseCase.execute('src', fixtureConfig);
    assert.equal(result.ok, true);
  });

  test('сценарій повертає дані, а не друкує і не завершує процес', async () => {
    const container = buildContainer({ files: brokenProject });
    const result = await container.checkArchitectureUseCase.execute('src', fixtureConfig);
    assert.equal(typeof result.ok, 'boolean');
    assert.ok(Array.isArray(result.violations));
  });
});

describe('RenderRepoMapUseCase', () => {
  test('укладається в бюджет токенів', async () => {
    const container = buildContainer({ files: fixedProject });
    for (const budget of [60, 150, 400, 2000]) {
      const result = await container.renderRepoMapUseCase.execute('src', fixtureConfig, { budget });
      assert.ok(
        result.allocation.usedTokens <= budget,
        `бюджет ${budget}, оцінка ${result.allocation.usedTokens}`,
      );
    }
  });

  test('менший бюджет означає меншу деталізацію, а не випадкове обрізання', async () => {
    const container = buildContainer({ files: fixedProject });
    const small = await container.renderRepoMapUseCase.execute('src', fixtureConfig, { budget: 60 });
    const large = await container.renderRepoMapUseCase.execute('src', fixtureConfig, { budget: 2000 });

    const detailWeight = (result) =>
      result.allocation.entries.reduce(
        (sum, entry) => sum + ['name', 'signature', 'full'].indexOf(entry.detail),
        0,
      );

    assert.ok(detailWeight(small) < detailWeight(large));
    assert.equal(small.allocation.entries.length, large.allocation.entries.length);
  });

  test('опис містить назви модулів і ключові розділи', async () => {
    const container = buildContainer({ files: fixedProject });
    const result = await container.renderRepoMapUseCase.execute('src', fixtureConfig, { budget: 2000 });

    assert.match(result.text, /Карта репозиторію/);
    assert.match(result.text, /src\/domain\/money\.js/);
    assert.match(result.text, /Ключові модулі/);
  });

  test('результат відтворюваний: два запуски дають однаковий текст (Q2)', async () => {
    const first = await buildContainer({ files: fixedProject }).renderRepoMapUseCase.execute(
      'src',
      fixtureConfig,
      { budget: 500 },
    );
    const second = await buildContainer({ files: fixedProject }).renderRepoMapUseCase.execute(
      'src',
      fixtureConfig,
      { budget: 500 },
    );
    assert.equal(first.text, second.text);
  });
});

describe('підміна адаптера', () => {
  test('той самий сценарій працює і з пам\'яті, і з диска — різниця лише в контейнері', async () => {
    const memory = buildContainer({ files: fixedProject });
    const disk = buildContainer();

    assert.equal(memory.buildGraphUseCase.constructor, disk.buildGraphUseCase.constructor);
    assert.notEqual(memory.scanner.constructor, disk.scanner.constructor);
  });
});
