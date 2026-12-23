/**
 * Composition root: єдине місце, де архітектура збирається з частин.
 *
 * Перехід з диска на пам'ять, зі своєї евристики токенів на точний
 * токенізатор, з Markdown на інший формат — це зміна цього файлу.
 * Ані src/domain, ані src/app при цьому не змінюються.
 */

import { readFile } from 'node:fs/promises';

import { BuildGraphUseCase } from '../app/buildGraphUseCase.js';
import { CheckArchitectureUseCase } from '../app/checkArchitectureUseCase.js';
import { RenderRepoMapUseCase } from '../app/renderRepoMapUseCase.js';
import { NodeFileScanner } from '../adapters/fs/nodeFileScanner.js';
import { InMemoryFileScanner } from '../adapters/fs/inMemoryFileScanner.js';
import { HeuristicTokenEstimator } from '../adapters/tokens/heuristicEstimator.js';
import { MarkdownRenderer } from '../adapters/render/markdownRenderer.js';
import { MermaidRenderer } from '../adapters/render/mermaidRenderer.js';
import { TextReportRenderer } from '../adapters/render/textReportRenderer.js';

export const DEFAULT_CONFIG = {
  layers: [{ name: 'src', match: '**' }],
  allow: { src: ['*'] },
  forbidCycles: true,
};

/**
 * @param {object} options
 * @param {Record<string,string>} [options.files] якщо задано — читаємо з пам'яті, а не з диска
 * @param {string} [options.baseDir]
 */
export function buildContainer({ files = null, baseDir = process.cwd() } = {}) {
  const scanner = files ? new InMemoryFileScanner(files) : new NodeFileScanner({ baseDir });
  const estimator = new HeuristicTokenEstimator();
  const markdown = new MarkdownRenderer();
  const mermaid = new MermaidRenderer();
  const report = new TextReportRenderer();

  const buildGraphUseCase = new BuildGraphUseCase({ scanner });
  const checkArchitectureUseCase = new CheckArchitectureUseCase({ buildGraphUseCase });
  const renderRepoMapUseCase = new RenderRepoMapUseCase({
    buildGraphUseCase,
    renderer: markdown,
    estimator,
  });

  return {
    scanner,
    estimator,
    renderers: { markdown, mermaid, report },
    buildGraphUseCase,
    checkArchitectureUseCase,
    renderRepoMapUseCase,
  };
}

/** Читає конфігурацію правил; за відсутності файлу повертає дефолт. */
export async function loadConfig(configPath) {
  if (!configPath) return DEFAULT_CONFIG;
  try {
    return JSON.parse(await readFile(configPath, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return DEFAULT_CONFIG;
    throw error;
  }
}
