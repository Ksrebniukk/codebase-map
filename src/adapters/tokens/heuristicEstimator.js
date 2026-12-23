/**
 * Оцінювач кількості токенів.
 *
 * Точний підрахунок залежить від токенізатора конкретної моделі, і
 * тягнути його сюди означало б прив'язати ядро до одного вендора.
 * Натомість використовується усталена евристика: приблизно 4 символи
 * на токен для латиниці та коду. Для розподілу бюджету важлива не
 * абсолютна точність, а те, щоб оцінка була монотонною і стабільною.
 *
 * Якщо знадобиться точність — це новий адаптер того самого порту.
 */

/** @implements {import('../../ports/index.js').TokenEstimatorPort} */
export class HeuristicTokenEstimator {
  constructor({ charsPerToken = 4 } = {}) {
    this.charsPerToken = charsPerToken;
  }

  estimate(text) {
    if (typeof text !== 'string' || text.length === 0) return 0;
    return Math.max(1, Math.ceil(text.length / this.charsPerToken));
  }
}
