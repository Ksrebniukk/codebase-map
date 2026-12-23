/**
 * Доменні помилки зі стабільними кодами.
 *
 * Домен не знає ні про CLI, ні про файлову систему. Код помилки —
 * єдиний контракт, за яким адаптер вирішує, що показати користувачу
 * і з яким кодом завершити процес.
 */

export class DomainError extends Error {
  constructor(message, code, details = {}) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    this.details = details;
  }
}

/** Конфігурація архітектурних правил не пройшла валідацію. */
export class ConfigValidationError extends DomainError {
  constructor(issues) {
    super('Конфігурація правил некоректна', 'CONFIG_INVALID', { issues });
  }
}

/** Модуль посилається сам на себе. */
export class SelfImportError extends DomainError {
  constructor(moduleId) {
    super(`Модуль імпортує сам себе: ${moduleId}`, 'SELF_IMPORT', { moduleId });
  }
}

/** Бюджет токенів занадто малий, щоб умістити хоч щось осмислене. */
export class BudgetTooSmallError extends DomainError {
  constructor(budget, minimum) {
    super(`Бюджет ${budget} токенів замалий, мінімум ${minimum}`, 'BUDGET_TOO_SMALL', { budget, minimum });
  }
}
