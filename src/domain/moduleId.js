/**
 * Ідентифікація модулів і розвʼязання імпортів.
 *
 * Модуль у графі — це рядок на кшталт "src/domain/graph.js": шлях
 * відносно кореня проєкту, завжди через "/". Жодних абсолютних шляхів
 * у домені: інакше граф, побудований на двох різних машинах,
 * був би різним, і Q2 (відтворюваність) не виконувалась би.
 */

const EXTENSIONS = ['.js', '.mjs', '.cjs', '.ts', '.jsx', '.tsx'];
const INDEX_FILES = EXTENSIONS.map((extension) => `index${extension}`);

/** Нормалізує шлях до вигляду, придатного для ідентифікатора модуля. */
export function normalizeId(rawPath) {
  return rawPath.replace(/\\/g, '/').replace(/^\.\//, '');
}

/** Зовнішня залежність: пакет або вбудований модуль Node. */
export function isExternal(specifier) {
  return !specifier.startsWith('.') && !specifier.startsWith('/');
}

/** Ім'я пакета без підшляху: "node:fs/promises" -> "node:fs", "a/b/c" -> "a/b" для @scope. */
export function packageName(specifier) {
  if (specifier.startsWith('node:')) return specifier.split('/')[0];
  const parts = specifier.split('/');
  if (specifier.startsWith('@')) return parts.slice(0, 2).join('/');
  return parts[0];
}

function dirnameOf(moduleId) {
  const index = moduleId.lastIndexOf('/');
  return index === -1 ? '' : moduleId.slice(0, index);
}

/** Склеює шлях без звернення до node:path, щоб домен лишався чистим. */
function joinPosix(base, relative) {
  const segments = base === '' ? [] : base.split('/');
  for (const segment of relative.split('/')) {
    if (segment === '' || segment === '.') continue;
    if (segment === '..') segments.pop();
    else segments.push(segment);
  }
  return segments.join('/');
}

/**
 * Перетворює специфікатор імпорту на ідентифікатор модуля.
 *
 * @param {string} fromId модуль, у якому стоїть import
 * @param {string} specifier те, що в лапках
 * @param {Set<string>} knownIds усі модулі проєкту
 * @returns {{kind: 'internal', id: string}
 *          | {kind: 'external', package: string}
 *          | {kind: 'unresolved', specifier: string}}
 */
export function resolveSpecifier(fromId, specifier, knownIds) {
  if (isExternal(specifier)) {
    return { kind: 'external', package: packageName(specifier) };
  }

  const base = joinPosix(dirnameOf(fromId), specifier);

  if (knownIds.has(base)) return { kind: 'internal', id: base };

  for (const extension of EXTENSIONS) {
    const candidate = `${base}${extension}`;
    if (knownIds.has(candidate)) return { kind: 'internal', id: candidate };
  }

  for (const indexFile of INDEX_FILES) {
    const candidate = base === '' ? indexFile : `${base}/${indexFile}`;
    if (knownIds.has(candidate)) return { kind: 'internal', id: candidate };
  }

  return { kind: 'unresolved', specifier };
}
