/**
 * Сценарій: побудувати граф і порахувати все, що з нього випливає.
 *
 * Прикладний шар склеює домен і порти, але сам не містить логіки:
 * розбір імпортів, цикли, метрики й правила живуть у домені.
 */

import { buildGraph, adjacency } from '../domain/graph.js';
import { findCycles } from '../domain/cycles.js';
import { computeMetrics, summarize } from '../domain/metrics.js';
import { assignLayers, validateConfig } from '../domain/rules.js';

export class BuildGraphUseCase {
  /** @param {{scanner: import('../ports/index.js').FileScannerPort}} deps */
  constructor({ scanner }) {
    this.scanner = scanner;
  }

  /**
   * @param {string} root каталог, який аналізуємо
   * @param {object} config архітектурні правила
   */
  async execute(root, config) {
    validateConfig(config);

    const files = await this.scanner.scan(root);
    const graph = assignLayers(buildGraph(files), config);
    const cycles = findCycles(adjacency(graph));
    const metrics = computeMetrics(graph);
    const summary = summarize(graph, metrics, cycles);

    return { graph, metrics, cycles, summary };
  }
}
