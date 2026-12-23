/**
 * Сценарій: перевірити архітектурні правила.
 *
 * Повертає структуру, а не друкує і не завершує процес: рішення про
 * формат виводу та код виходу ухвалює CLI-адаптер (ADR-0003).
 */

import { checkRules } from '../domain/rules.js';

export class CheckArchitectureUseCase {
  constructor({ buildGraphUseCase }) {
    this.buildGraphUseCase = buildGraphUseCase;
  }

  async execute(root, config) {
    const built = await this.buildGraphUseCase.execute(root, config);
    const violations = checkRules(built.graph, built.metrics, built.cycles, config);

    const errors = violations.filter((item) => item.severity === 'error');
    const warnings = violations.filter((item) => item.severity === 'warning');

    return {
      ...built,
      violations,
      errors,
      warnings,
      ok: errors.length === 0,
    };
  }
}
