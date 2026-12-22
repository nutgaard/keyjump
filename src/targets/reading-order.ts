/** Sorts elements by on-screen position: top to bottom, then left to right. */
export function inReadingOrder<T extends Element>(elements: T[]): T[] {
  const positioned = elements.map((element) => {
    const rect = element.getBoundingClientRect();
    return { element, top: Math.round(rect.top), left: Math.round(rect.left) };
  });
  positioned.sort((a, b) => a.top - b.top || a.left - b.left);
  return positioned.map(({ element }) => element);
}
