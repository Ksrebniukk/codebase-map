/**
 * Розподіл бюджету токенів (ADR-0004).
 *
 * Задача: описати репозиторій так, щоб опис уліз у заданий бюджет,
 * але не перетворився на випадково обрізаний текст. Наївне рішення
 * "беремо файли підряд, поки не скінчиться місце" дає опис, у якому
 * є перші файли за алфавітом і немає найважливіших.
 *
 * Тут бюджет розподіляється у два проходи:
 *   1) кожен модуль отримує мінімальний рівень (саме ім'я) —
 *      так агент бачить повну карту репозиторію;
 *   2) залишок витрачається на деталізацію, від найважливіших
 *      модулів до найменш важливих.
 *
 * Модуль нічого не знає про формат тексту: він працює з вартістю
 * рівнів, яку рахує той, хто цей текст будує.
 */

import { BudgetTooSmallError } from './errors.js';

export const DETAIL_LEVELS = ['name', 'signature', 'full'];

/**
 * @param {object} params
 * @param {Array<{id:string, importance:number, costs:{name:number, signature:number, full:number}}>} params.items
 * @param {number} params.budget бюджет у токенах
 * @param {number} [params.overhead] вартість заголовків та службового тексту
 * @returns {{entries: Array<{id:string, detail:string, tokens:number}>, usedTokens:number, omitted:number, truncated:boolean}}
 */
export function allocate({ items, budget, overhead = 0 }) {
  if (!Number.isFinite(budget) || budget <= overhead) {
    throw new BudgetTooSmallError(budget, overhead + 1);
  }

  const ranked = [...items].sort(
    (a, b) => b.importance - a.importance || a.id.localeCompare(b.id),
  );

  let remaining = budget - overhead;
  const chosen = new Map();
  let omitted = 0;

  // Прохід 1: мінімальний рівень для всіх, поки вистачає бюджету.
  for (const item of ranked) {
    const cost = item.costs.name;
    if (cost <= remaining) {
      chosen.set(item.id, { id: item.id, detail: 'name', tokens: cost });
      remaining -= cost;
    } else {
      omitted += 1;
    }
  }

  // Прохід 2: підвищення деталізації за важливістю.
  for (const level of ['signature', 'full']) {
    for (const item of ranked) {
      const current = chosen.get(item.id);
      if (!current) continue;
      const delta = item.costs[level] - current.tokens;
      if (delta <= 0 || delta > remaining) continue;
      remaining -= delta;
      current.detail = level;
      current.tokens = item.costs[level];
    }
  }

  const entries = ranked.filter((item) => chosen.has(item.id)).map((item) => chosen.get(item.id));
  const usedTokens = overhead + entries.reduce((sum, entry) => sum + entry.tokens, 0);

  return { entries, usedTokens, omitted, truncated: omitted > 0 };
}
