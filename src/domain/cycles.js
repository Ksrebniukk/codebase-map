/**
 * Пошук циклічних залежностей — алгоритм Тар'яна (сильно зв'язні компоненти).
 *
 * Чому не наївний обхід у глибину з позначками: він знаходить "якийсь"
 * цикл, а нам потрібні всі компоненти та стабільний результат. Тар'ян
 * дає обидві властивості за один прохід, O(V+E).
 *
 * Реалізація ітеративна: на великих репозиторіях рекурсія впирається
 * у стек викликів.
 */

/**
 * @param {Map<string, string[]>} adjacency
 * @returns {string[][]} цикли, кожен відсортований, список — детермінований
 */
export function findCycles(adjacency) {
  const index = new Map();
  const lowLink = new Map();
  const onStack = new Set();
  const stack = [];
  const components = [];
  let counter = 0;

  const ids = [...adjacency.keys()].sort((a, b) => a.localeCompare(b));

  for (const start of ids) {
    if (index.has(start)) continue;

    const work = [{ node: start, edgeIndex: 0 }];
    index.set(start, counter);
    lowLink.set(start, counter);
    counter += 1;
    stack.push(start);
    onStack.add(start);

    while (work.length > 0) {
      const frame = work[work.length - 1];
      const neighbours = adjacency.get(frame.node) ?? [];

      if (frame.edgeIndex < neighbours.length) {
        const next = neighbours[frame.edgeIndex];
        frame.edgeIndex += 1;

        if (!index.has(next)) {
          index.set(next, counter);
          lowLink.set(next, counter);
          counter += 1;
          stack.push(next);
          onStack.add(next);
          work.push({ node: next, edgeIndex: 0 });
        } else if (onStack.has(next)) {
          lowLink.set(frame.node, Math.min(lowLink.get(frame.node), index.get(next)));
        }
        continue;
      }

      work.pop();

      if (work.length > 0) {
        const parent = work[work.length - 1].node;
        lowLink.set(parent, Math.min(lowLink.get(parent), lowLink.get(frame.node)));
      }

      if (lowLink.get(frame.node) === index.get(frame.node)) {
        const component = [];
        let member;
        do {
          member = stack.pop();
          onStack.delete(member);
          component.push(member);
        } while (member !== frame.node);

        const selfLoop = component.length === 1 && (adjacency.get(component[0]) ?? []).includes(component[0]);
        if (component.length > 1 || selfLoop) {
          components.push(component.sort((a, b) => a.localeCompare(b)));
        }
      }
    }
  }

  return components.sort((a, b) => b.length - a.length || a[0].localeCompare(b[0]));
}
