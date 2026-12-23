import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { allocate } from '../src/domain/budget.js';
import { BudgetTooSmallError } from '../src/domain/errors.js';

const item = (id, importance, name, signature, full) => ({
  id,
  importance,
  costs: { name, signature, full },
});

const items = [
  item('core.js', 0.5, 2, 6, 14),
  item('mid.js', 0.3, 2, 6, 14),
  item('leaf.js', 0.1, 2, 6, 14),
  item('tiny.js', 0.05, 2, 6, 14),
];

describe('розподіл бюджету', () => {
  test('великий бюджет дає повну деталізацію всім', () => {
    const result = allocate({ items, budget: 1000 });
    assert.equal(result.entries.length, 4);
    assert.ok(result.entries.every((entry) => entry.detail === 'full'));
    assert.equal(result.omitted, 0);
  });

  test('не перевищує бюджет', () => {
    for (const budget of [9, 12, 20, 31, 44, 57]) {
      const result = allocate({ items, budget });
      assert.ok(result.usedTokens <= budget, `бюджет ${budget}, витрачено ${result.usedTokens}`);
    }
  });

  test('спершу покриває всі модулі іменами, і лише потім деталізує', () => {
    const result = allocate({ items, budget: 12 });
    assert.equal(result.entries.length, 4, 'усі модулі мають бути у карті');
    assert.equal(result.omitted, 0);
  });

  test('деталізація дістається найважливішим', () => {
    const result = allocate({ items, budget: 20 });
    const byId = Object.fromEntries(result.entries.map((entry) => [entry.id, entry.detail]));

    assert.equal(byId['core.js'], 'signature');
    assert.equal(byId['tiny.js'], 'name');
  });

  test('якщо бюджету бракує навіть на імена, найменш важливі відсікаються', () => {
    const result = allocate({ items, budget: 5 });
    assert.equal(result.entries.length, 2);
    assert.equal(result.omitted, 2);
    assert.equal(result.truncated, true);
    assert.deepEqual(result.entries.map((entry) => entry.id), ['core.js', 'mid.js']);
  });

  test('порядок результату визначається важливістю, а не входом', () => {
    const direct = allocate({ items, budget: 20 });
    const shuffled = allocate({ items: [...items].reverse(), budget: 20 });
    assert.deepEqual(direct.entries, shuffled.entries);
  });

  test('однакова важливість розривається за ім\'ям — результат стабільний', () => {
    const tied = [item('b.js', 0.2, 2, 6, 14), item('a.js', 0.2, 2, 6, 14)];
    const result = allocate({ items: tied, budget: 9 });
    assert.equal(result.entries[0].id, 'a.js');
  });

  test('службовий текст враховується в бюджеті', () => {
    const withoutOverhead = allocate({ items, budget: 30 });
    const withOverhead = allocate({ items, budget: 30, overhead: 10 });
    assert.ok(withOverhead.usedTokens <= 30);
    assert.ok(withOverhead.usedTokens > withoutOverhead.usedTokens - 30);
  });

  test('замалий бюджет — доменна помилка, а не порожній результат', () => {
    assert.throws(
      () => allocate({ items, budget: 5, overhead: 10 }),
      (error) => error instanceof BudgetTooSmallError && error.code === 'BUDGET_TOO_SMALL',
    );
  });

  test('порожній список модулів не ламає розподіл', () => {
    const result = allocate({ items: [], budget: 100 });
    assert.deepEqual(result.entries, []);
    assert.equal(result.omitted, 0);
  });
});
