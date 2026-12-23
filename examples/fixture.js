/**
 * Навчальний проєкт із навмисними дефектами.
 *
 * Використовується і в демо, і в тестах: він містить рівно два
 * порушення, тому легко перевірити, що аналізатор знаходить саме їх,
 * а не "щось схоже".
 *
 * Дефект 1: домен залежить від адаптера (порушення напрямку залежностей)
 * Дефект 2: цикл між адаптером і доменом
 */

export const brokenProject = {
  'src/domain/order.js': `
import { formatMoney } from '../adapters/formatter.js';
import { Money } from './money.js';

export function describeOrder(order) {
  return formatMoney(new Money(order.total));
}
`,
  'src/domain/money.js': `
export class Money {
  constructor(amount) { this.amount = amount; }
}
`,
  'src/adapters/formatter.js': `
import { describeOrder } from '../domain/order.js';

export function formatMoney(money) {
  return String(money.amount);
}

export function debugOrder(order) {
  return describeOrder(order);
}
`,
  'src/app/checkout.js': `
import { describeOrder } from '../domain/order.js';
import { Money } from '../domain/money.js';

export function checkout(order) {
  return { text: describeOrder(order), total: new Money(order.total) };
}
`,
  'src/ports/index.js': `
export const PORTS = ['StoragePort'];
`,
};

/** Той самий набір шарів, що і в основному проєкті. */
export const fixtureConfig = {
  layers: [
    { name: 'domain', match: 'src/domain/**' },
    { name: 'ports', match: 'src/ports/**' },
    { name: 'app', match: 'src/app/**' },
    { name: 'adapters', match: 'src/adapters/**' },
  ],
  allow: {
    domain: ['domain'],
    ports: [],
    app: ['app', 'domain', 'ports'],
    adapters: ['adapters', 'domain', 'ports'],
  },
  forbidCycles: true,
  maxFanOut: 12,
};

/** Чистий варіант: залежність розвернуто, цикл зник. */
export const fixedProject = {
  ...brokenProject,
  'src/domain/order.js': `
import { Money } from './money.js';

export function describeOrder(order, format) {
  return format(new Money(order.total));
}
`,
  'src/adapters/formatter.js': `
export function formatMoney(money) {
  return String(money.amount);
}
`,
};
