/**
 * Сканер файлів на диску.
 *
 * Єдине місце в проєкті, яке звертається до файлової системи для
 * читання вихідних кодів. Повертає шляхи відносно кореня і сортує
 * результат, щоб граф не залежав від порядку обходу каталогів.
 */

import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const DEFAULT_EXTENSIONS = ['.js', '.mjs', '.cjs', '.ts', '.jsx', '.tsx'];
const DEFAULT_IGNORED = new Set(['node_modules', '.git', 'dist', 'build', 'coverage', 'out']);

/** @implements {import('../../ports/index.js').FileScannerPort} */
export class NodeFileScanner {
  constructor({ extensions = DEFAULT_EXTENSIONS, ignore = DEFAULT_IGNORED, baseDir = process.cwd() } = {}) {
    this.extensions = extensions;
    this.ignore = ignore instanceof Set ? ignore : new Set(ignore);
    this.baseDir = baseDir;
  }

  async scan(root) {
    const absoluteRoot = path.resolve(this.baseDir, root);
    const collected = [];
    await this.#walk(absoluteRoot, collected);

    const files = await Promise.all(
      collected.map(async (absolutePath) => ({
        id: path.relative(this.baseDir, absolutePath).split(path.sep).join('/'),
        source: await readFile(absolutePath, 'utf8'),
      })),
    );

    return files.sort((a, b) => a.id.localeCompare(b.id));
  }

  async #walk(directory, collected) {
    let entries;
    try {
      entries = await readdir(directory, { withFileTypes: true });
    } catch {
      return; // каталогу немає або немає прав — просто нічого не додаємо
    }

    for (const entry of entries) {
      if (this.ignore.has(entry.name)) continue;
      const full = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        await this.#walk(full, collected);
      } else if (this.extensions.includes(path.extname(entry.name))) {
        collected.push(full);
      }
    }
  }
}
