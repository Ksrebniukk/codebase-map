/**
 * Сканер із пам'яті: той самий порт, але джерело — звичайний об'єкт.
 *
 * Завдяки йому тести на граф, цикли й правила не торкаються диска
 * і не потребують тимчасових каталогів.
 */

/** @implements {import('../../ports/index.js').FileScannerPort} */
export class InMemoryFileScanner {
  /** @param {Record<string, string>} files мапа "шлях -> вихідний код" */
  constructor(files = {}) {
    this.files = files;
  }

  async scan(root) {
    const prefix = root === '' || root === '.' ? '' : `${root.replace(/\/$/, '')}/`;
    return Object.entries(this.files)
      .filter(([id]) => prefix === '' || id.startsWith(prefix))
      .map(([id, source]) => ({ id, source }))
      .sort((a, b) => a.id.localeCompare(b.id));
  }
}
