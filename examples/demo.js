/**
 * Наскрізне демо: спочатку "хворий" проєкт, потім той самий після
 * виправлення, і нарешті аналіз власного коду інструмента.
 *
 * Запуск: npm run demo
 */

import { buildContainer, loadConfig } from '../src/config/container.js';
import { brokenProject, fixedProject, fixtureConfig } from './fixture.js';

const line = (title) => console.log(`\n=== ${title} ===\n`);

line('1. Проєкт із дефектами: що знайшов аналізатор');
const broken = buildContainer({ files: brokenProject });
const brokenResult = await broken.checkArchitectureUseCase.execute('src', fixtureConfig);
console.log(broken.renderers.report.render(brokenResult));
console.log(`\nкод виходу CLI був би: ${brokenResult.ok ? 0 : 1}`);

line('2. Той самий проєкт після інверсії залежності');
const fixed = buildContainer({ files: fixedProject });
const fixedResult = await fixed.checkArchitectureUseCase.execute('src', fixtureConfig);
console.log(fixed.renderers.report.render(fixedResult));

line('3. Метрики: хто ядро, а хто листок');
for (const node of fixedResult.graph.nodes) {
  const metric = fixedResult.metrics.get(node.id);
  console.log(
    `  ${node.id.padEnd(28)} шар ${String(node.layer).padEnd(9)} ` +
      `fan-in ${metric.fanIn}  fan-out ${metric.fanOut}  нестабільність ${metric.instability}`,
  );
}

line('4. Діаграма залежностей (Mermaid)');
console.log(fixed.renderers.mermaid.render(fixedResult.graph, fixedResult.metrics, fixedResult.violations));

line('5. Опис репозиторію під різні бюджети токенів');
const self = buildContainer();
const selfConfig = await loadConfig('codemap.config.json');

for (const budget of [150, 400, 2000]) {
  const map = await self.renderRepoMapUseCase.execute('src', selfConfig, { budget });
  const levels = map.allocation.entries.reduce((acc, entry) => {
    acc[entry.detail] = (acc[entry.detail] ?? 0) + 1;
    return acc;
  }, {});
  console.log(
    `  бюджет ${String(budget).padStart(4)}: витрачено ${map.allocation.usedTokens}, ` +
      `модулів у описі ${map.allocation.entries.length}, не вмістилось ${map.allocation.omitted}, ` +
      `деталізація ${JSON.stringify(levels)}`,
  );
}

line('6. Інструмент перевіряє власну архітектуру');
const selfCheck = await self.checkArchitectureUseCase.execute('src', selfConfig);
console.log(self.renderers.report.render(selfCheck));
console.log(`\nвисновок: заявлена архітектура ${selfCheck.ok ? 'дотримана' : 'порушена'}`);
