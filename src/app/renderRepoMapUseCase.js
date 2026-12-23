/**
 * Сценарій: опис репозиторію під заданий бюджет токенів.
 *
 * Порядок важливий: спершу будуємо граф і метрики, потім рендерер
 * готує варіанти опису кожного модуля, далі домен розподіляє бюджет,
 * і лише тоді складається фінальний текст. Рендерер не знає про
 * бюджет, домен не знає про формат тексту.
 */

import { allocate } from '../domain/budget.js';

export class RenderRepoMapUseCase {
  constructor({ buildGraphUseCase, renderer, estimator }) {
    this.buildGraphUseCase = buildGraphUseCase;
    this.renderer = renderer;
    this.estimator = estimator;
  }

  /**
   * @param {string} root
   * @param {object} config
   * @param {{budget?: number}} options
   */
  async execute(root, config, { budget = 2000 } = {}) {
    const built = await this.buildGraphUseCase.execute(root, config);

    const variants = new Map();
    const items = built.graph.nodes.map((node) => {
      const metric = built.metrics.get(node.id);
      const rendered = this.renderer.moduleVariants(node, metric);
      variants.set(node.id, rendered);

      return {
        id: node.id,
        importance: metric.importance,
        costs: {
          name: this.estimator.estimate(rendered.name),
          signature: this.estimator.estimate(rendered.signature),
          full: this.estimator.estimate(rendered.full),
        },
      };
    });

    const overhead = this.estimator.estimate(this.#headerSample(built.summary));
    const allocation = allocate({ items, budget, overhead });

    const text = this.renderer.assemble(allocation.entries, {
      graph: built.graph,
      metrics: built.metrics,
      summary: built.summary,
      budget,
      usedTokens: allocation.usedTokens,
      omitted: allocation.omitted,
      variants,
    });

    return {
      ...built,
      text,
      allocation,
      actualTokens: this.estimator.estimate(text),
    };
  }

  #headerSample(summary) {
    return `# Карта репозиторію\nМодулів: ${summary.modules}, залежностей: ${summary.dependencies}\n`;
  }
}
