#!/usr/bin/env node
/**
 * CLI — адаптер командного рядка.
 *
 * Розбирає аргументи, викликає сценарій, друкує результат і повертає
 * код виходу. Жодної логіки аналізу тут немає: команда check завершує
 * процес кодом 1 лише тому, що сценарій повернув ok: false.
 */

import { buildContainer, loadConfig, DEFAULT_CONFIG } from '../src/config/container.js';
import { DomainError } from '../src/domain/errors.js';

const USAGE = `
codemap — граф залежностей, перевірка архітектури та опис репозиторію для AI

Використання:
  codemap map   <каталог> [--budget N] [--config шлях] [--json]
  codemap check <каталог> [--config шлях] [--json]
  codemap graph <каталог> [--config шлях]

Команди:
  map     опис репозиторію, стиснений під бюджет токенів (типово 2000)
  check   перевірка архітектурних правил; код виходу 1, якщо є помилки
  graph   діаграма залежностей у форматі Mermaid

Приклади:
  codemap check src
  codemap map src --budget 800
  codemap graph src > docs/graph.mmd
`.trim();

function parseArgs(argv) {
  const [command, ...rest] = argv;
  const positional = [];
  const options = { json: false, budget: 2000, config: 'codemap.config.json' };

  for (let index = 0; index < rest.length; index += 1) {
    const arg = rest[index];
    if (arg === '--json') options.json = true;
    else if (arg === '--budget') options.budget = Number(rest[++index]);
    else if (arg === '--config') options.config = rest[++index];
    else if (arg === '--help' || arg === '-h') options.help = true;
    else positional.push(arg);
  }

  return { command, root: positional[0] ?? 'src', options };
}

async function main() {
  const { command, root, options } = parseArgs(process.argv.slice(2));

  if (!command || options.help || command === 'help') {
    console.log(USAGE);
    return 0;
  }

  const config = await loadConfig(options.config).catch(() => DEFAULT_CONFIG);
  const container = buildContainer();

  if (command === 'map') {
    const result = await container.renderRepoMapUseCase.execute(root, config, { budget: options.budget });
    if (options.json) {
      console.log(JSON.stringify({ summary: result.summary, allocation: result.allocation }, null, 2));
    } else {
      process.stdout.write(result.text);
    }
    return 0;
  }

  if (command === 'check') {
    const result = await container.checkArchitectureUseCase.execute(root, config);
    if (options.json) {
      console.log(JSON.stringify({ ok: result.ok, summary: result.summary, violations: result.violations }, null, 2));
    } else {
      console.log(container.renderers.report.render(result));
    }
    return result.ok ? 0 : 1;
  }

  if (command === 'graph') {
    const result = await container.checkArchitectureUseCase.execute(root, config);
    console.log(container.renderers.mermaid.render(result.graph, result.metrics, result.violations));
    return 0;
  }

  console.error(`Невідома команда: ${command}\n`);
  console.error(USAGE);
  return 2;
}

main()
  .then((code) => process.exit(code))
  .catch((error) => {
    if (error instanceof DomainError) {
      console.error(`[${error.code}] ${error.message}`);
      if (error.details?.issues) for (const issue of error.details.issues) console.error(`  - ${issue}`);
      process.exit(2);
    }
    console.error(error);
    process.exit(2);
  });
