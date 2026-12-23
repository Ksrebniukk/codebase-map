/**
 * Порти — контракти між ядром і зовнішнім світом.
 *
 * Реалізацій тут немає. Домен і прикладний шар залежать лише від цих
 * описів, конкретні адаптери підставляються в src/config/container.js.
 * Саме тому граф можна побудувати і з диска, і з об'єкта в пам'яті,
 * не змінивши жодного рядка логіки (Q4).
 *
 * @typedef {object} FileScannerPort
 * @property {(root: string) => Promise<Array<{id: string, source: string}>>} scan
 *
 * @typedef {object} TokenEstimatorPort
 * @property {(text: string) => number} estimate
 *
 * @typedef {object} RendererPort
 * @property {(node: object, metric: object) => {name: string, signature: string, full: string}} moduleVariants
 * @property {(entries: Array, context: object) => string} assemble
 *
 * @typedef {object} ConfigLoaderPort
 * @property {(path: string|null) => Promise<object>} load
 */

export const PORTS = Object.freeze([
  'FileScannerPort',
  'TokenEstimatorPort',
  'RendererPort',
  'ConfigLoaderPort',
]);
