/** Key Jump's Targets: links, enabled form controls and contenteditable elements. */
const TARGET_SELECTOR = [
  "a[href]",
  'input:not([type="hidden" i]):enabled',
  "textarea:enabled",
  "select:enabled",
  "button:enabled",
  '[contenteditable]:not([contenteditable="false" i])',
].join(", ");

/** Returns the page's Targets in DOM order. */
export function collectTargets(root: ParentNode = document): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(TARGET_SELECTOR));
}
