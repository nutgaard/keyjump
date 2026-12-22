/** Returns the page's Targets in DOM order. */
export function collectTargets(root: ParentNode = document): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>("a[href], button"));
}
