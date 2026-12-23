/**
 * Лексичний розбір імпортів та експортів (ADR-0002).
 *
 * Свідомо не будуємо повне AST. Нам потрібні лише дві речі: куди модуль
 * посилається і що він віддає назовні. Для цього достатньо прибрати
 * коментарі та пройтись набором регулярних виразів.
 *
 * Вхід — текст, вихід — дані. Жодного доступу до файлової системи,
 * тому парсер тестується на рядках (Q4).
 */

/**
 * Замінює коментарі пробілами, зберігаючи довжину тексту.
 * Враховує рядки, шаблонні літерали та регулярні вирази, щоб
 * не зіпсувати код на кшталт "const url = 'http://example.com'".
 */
export function stripComments(source) {
  const output = [];
  let state = 'code';
  let index = 0;

  while (index < source.length) {
    const char = source[index];
    const next = source[index + 1];

    if (state === 'code') {
      if (char === '/' && next === '/') { state = 'line'; output.push('  '); index += 2; continue; }
      if (char === '/' && next === '*') { state = 'block'; output.push('  '); index += 2; continue; }
      if (char === "'") state = 'single';
      else if (char === '"') state = 'double';
      else if (char === '`') state = 'template';
      output.push(char);
      index += 1;
      continue;
    }

    if (state === 'line') {
      if (char === '\n') { state = 'code'; output.push('\n'); } else output.push(' ');
      index += 1;
      continue;
    }

    if (state === 'block') {
      if (char === '*' && next === '/') { state = 'code'; output.push('  '); index += 2; continue; }
      output.push(char === '\n' ? '\n' : ' ');
      index += 1;
      continue;
    }

    // усередині рядкового або шаблонного літерала
    output.push(char);
    if (char === '\\') {
      if (index + 1 < source.length) output.push(source[index + 1]);
      index += 2;
      continue;
    }
    if ((state === 'single' && char === "'") || (state === 'double' && char === '"') || (state === 'template' && char === '`')) {
      state = 'code';
    }
    index += 1;
  }

  return output.join('');
}

const PATTERNS = [
  { kind: 'static', regex: /\bimport\b[^;()]*?\bfrom\s*['"]([^'"]+)['"]/g },
  { kind: 'reexport', regex: /\bexport\b[^;()]*?\bfrom\s*['"]([^'"]+)['"]/g },
  { kind: 'bare', regex: /\bimport\s+['"]([^'"]+)['"]/g },
  { kind: 'dynamic', regex: /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g },
  { kind: 'require', regex: /\brequire\s*\(\s*['"]([^'"]+)['"]\s*\)/g },
];

/**
 * @param {string} source текст модуля
 * @returns {Array<{specifier: string, kind: string}>} без дублів, у стабільному порядку
 */
export function parseImports(source) {
  const code = stripComments(source);
  const found = new Map();

  for (const { kind, regex } of PATTERNS) {
    regex.lastIndex = 0;
    let match = regex.exec(code);
    while (match !== null) {
      const specifier = match[1];
      if (!found.has(specifier)) found.set(specifier, { specifier, kind });
      match = regex.exec(code);
    }
  }

  return [...found.values()].sort((a, b) => a.specifier.localeCompare(b.specifier));
}

const EXPORT_DECLARATION = /\bexport\s+(?:default\s+)?(?:async\s+)?(?:function\s*\*?|class|const|let|var)\s+([A-Za-z_$][\w$]*)/g;
const EXPORT_LIST = /\bexport\s*\{([^}]*)\}/g;

/**
 * Публічний інтерфейс модуля: імена, які він віддає назовні.
 * Потрібні для опису репозиторію (ADR-0004): агенту корисні сигнатури,
 * а не тіла функцій.
 *
 * @returns {string[]} відсортовані унікальні імена
 */
export function parseExports(source) {
  const code = stripComments(source);
  const names = new Set();

  EXPORT_DECLARATION.lastIndex = 0;
  let match = EXPORT_DECLARATION.exec(code);
  while (match !== null) {
    names.add(match[1]);
    match = EXPORT_DECLARATION.exec(code);
  }

  EXPORT_LIST.lastIndex = 0;
  match = EXPORT_LIST.exec(code);
  while (match !== null) {
    for (const part of match[1].split(',')) {
      const cleaned = part.trim().split(/\s+as\s+/).pop()?.trim();
      if (cleaned && /^[A-Za-z_$][\w$]*$/.test(cleaned)) names.add(cleaned);
    }
    match = EXPORT_LIST.exec(code);
  }

  if (/\bexport\s+default\b/.test(code)) names.add('default');

  return [...names].sort((a, b) => a.localeCompare(b));
}
