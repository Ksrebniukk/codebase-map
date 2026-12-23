/**
 * Архітектурні правила як дані (ADR-0003).
 *
 * Шари й дозволені залежності описані в codemap.config.json, а не
 * зашиті в код. Правило "домен не знає про адаптери" перестає бути
 * усною домовленістю і стає перевіркою, яку можна запустити в CI.
 */

import { ConfigValidationError } from './errors.js';

/**
 * Перетворює шаблон шляху на регулярний вираз.
 *
 *   "src/domain/**"  -> усе всередині каталогу, на будь-якій глибині
 *   "src/**\/*.js"    -> файли .js у src та в будь-якому підкаталозі
 *   "src/*.js"       -> лише безпосередньо в src
 *
 * Порядок заміни важливий: "**" треба обробити раніше за "*",
 * інакше подвійна зірочка розпадеться на дві одинарні й перестане
 * перетинати межі каталогів.
 */
export function patternToRegExp(pattern) {
  const GLOBSTAR_SLASH = '\u0001';
  const GLOBSTAR = '\u0002';

  const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&');

  const expanded = escaped
    .replace(/\/\*\*\//g, GLOBSTAR_SLASH)
    .replace(/\*\*/g, GLOBSTAR)
    .replace(/\*/g, '[^/]*')
    .replace(new RegExp(GLOBSTAR_SLASH, 'g'), '/(?:.*/)?')
    .replace(new RegExp(GLOBSTAR, 'g'), '.*');

  return new RegExp(`^${expanded}$`);
}

export function validateConfig(config) {
  const issues = [];

  if (config === null || typeof config !== 'object') {
    throw new ConfigValidationError(['config: має бути об\'єктом']);
  }
  if (!Array.isArray(config.layers) || config.layers.length === 0) {
    issues.push('layers: має бути непорожнім масивом');
  } else {
    const names = new Set();
    config.layers.forEach((layer, position) => {
      if (typeof layer.name !== 'string' || layer.name.length === 0) {
        issues.push(`layers[${position}].name: обов'язкове`);
      } else if (names.has(layer.name)) {
        issues.push(`layers[${position}].name: шар "${layer.name}" дублюється`);
      } else {
        names.add(layer.name);
      }
      if (typeof layer.match !== 'string' || layer.match.length === 0) {
        issues.push(`layers[${position}].match: обов'язковий шаблон шляху`);
      }
    });

    if (config.allow !== undefined) {
      if (typeof config.allow !== 'object' || Array.isArray(config.allow)) {
        issues.push('allow: має бути об\'єктом');
      } else {
        for (const [layer, allowed] of Object.entries(config.allow)) {
          if (!names.has(layer)) issues.push(`allow.${layer}: невідомий шар`);
          if (!Array.isArray(allowed)) {
            issues.push(`allow.${layer}: має бути масивом`);
            continue;
          }
          for (const target of allowed) {
            if (target !== '*' && !names.has(target)) {
              issues.push(`allow.${layer}: невідомий шар "${target}"`);
            }
          }
        }
      }
    }
  }

  if (config.maxFanOut !== undefined && (!Number.isInteger(config.maxFanOut) || config.maxFanOut < 1)) {
    issues.push('maxFanOut: ціле число від 1');
  }

  if (issues.length > 0) throw new ConfigValidationError(issues);
  return config;
}

/** Проставляє кожному вузлу шар. Перший шаблон, що збігся, виграє. */
export function assignLayers(graph, config) {
  const matchers = config.layers.map((layer) => ({ name: layer.name, regex: patternToRegExp(layer.match) }));

  for (const node of graph.nodes) {
    const matched = matchers.find((matcher) => matcher.regex.test(node.id));
    node.layer = matched ? matched.name : null;
  }

  return graph;
}

function isAllowed(config, fromLayer, toLayer) {
  if (fromLayer === null || toLayer === null) return true;
  if (fromLayer === toLayer) {
    const own = config.allow?.[fromLayer];
    return own === undefined || own.includes('*') || own.includes(fromLayer);
  }
  const allowed = config.allow?.[fromLayer];
  if (allowed === undefined) return true;
  return allowed.includes('*') || allowed.includes(toLayer);
}

/**
 * @returns {Array<{type:string, severity:'error'|'warning', message:string, from?:string, to?:string}>}
 */
export function checkRules(graph, metrics, cycles, config) {
  const violations = [];
  const layerOf = new Map(graph.nodes.map((node) => [node.id, node.layer]));

  for (const edge of graph.edges) {
    const fromLayer = layerOf.get(edge.from) ?? null;
    const toLayer = layerOf.get(edge.to) ?? null;
    if (!isAllowed(config, fromLayer, toLayer)) {
      violations.push({
        type: 'layer',
        severity: 'error',
        from: edge.from,
        to: edge.to,
        message: `шар "${fromLayer}" не має права залежати від шару "${toLayer}"`,
      });
    }
  }

  if (config.forbidCycles !== false) {
    for (const cycle of cycles) {
      violations.push({
        type: 'cycle',
        severity: 'error',
        modules: cycle,
        message: `циклічна залежність: ${cycle.join(' -> ')}`,
      });
    }
  }

  if (config.maxFanOut !== undefined) {
    for (const node of graph.nodes) {
      const fanOut = metrics.get(node.id)?.fanOut ?? 0;
      if (fanOut > config.maxFanOut) {
        violations.push({
          type: 'fan-out',
          severity: 'warning',
          from: node.id,
          message: `модуль залежить від ${fanOut} інших, межа ${config.maxFanOut}`,
        });
      }
    }
  }

  for (const entry of graph.unresolved) {
    violations.push({
      type: 'unresolved',
      severity: 'warning',
      from: entry.from,
      message: `не вдалося розв'язати імпорт "${entry.specifier}"`,
    });
  }

  return violations.sort(
    (a, b) =>
      a.severity.localeCompare(b.severity) ||
      a.type.localeCompare(b.type) ||
      (a.from ?? '').localeCompare(b.from ?? ''),
  );
}
