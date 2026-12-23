/**
 * Текстовий звіт перевірки архітектури для консолі та CI.
 */

export class TextReportRenderer {
  render({ summary, violations }) {
    const lines = [];
    const errors = violations.filter((item) => item.severity === 'error');
    const warnings = violations.filter((item) => item.severity === 'warning');

    lines.push(
      `Модулів: ${summary.modules} · залежностей: ${summary.dependencies} · ` +
        `середній fan-out: ${summary.averageFanOut} · циклів: ${summary.cycles}`,
    );
    lines.push('');

    if (violations.length === 0) {
      lines.push('Порушень архітектурних правил не знайдено.');
      return lines.join('\n');
    }

    if (errors.length > 0) {
      lines.push(`Помилки (${errors.length}):`);
      for (const item of errors) lines.push(`  [${item.type}] ${describe(item)}`);
      lines.push('');
    }

    if (warnings.length > 0) {
      lines.push(`Попередження (${warnings.length}):`);
      for (const item of warnings) lines.push(`  [${item.type}] ${describe(item)}`);
    }

    return lines.join('\n');
  }
}

function describe(item) {
  if (item.type === 'cycle') return item.message;
  if (item.to) return `${item.from} -> ${item.to}: ${item.message}`;
  return `${item.from}: ${item.message}`;
}
