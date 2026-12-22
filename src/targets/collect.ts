/** Key Jump's Targets: links, enabled form controls and contenteditable elements. */
const TARGET_SELECTOR = [
  "a[href]",
  'input:not([type="hidden" i]):enabled',
  "textarea:enabled",
  "select:enabled",
  "button:enabled",
  '[contenteditable]:not([contenteditable="false" i])',
].join(", ");

/** Returns the page's Targets in DOM order, including those inside shadow roots at any depth. */
export function collectTargets(root: ParentNode = document): HTMLElement[] {
  const targets: HTMLElement[] = [];
  for (const element of root.querySelectorAll("*")) {
    if (!(element instanceof HTMLElement)) continue;
    if (element.matches(TARGET_SELECTOR)) targets.push(element);
    const shadow = shadowRootOf(element);
    if (shadow) targets.push(...collectTargets(shadow));
  }
  return targets;
}

/**
 * The element's shadow root, open or closed. Closed roots are reachable only through the extension-only
 * `dom` API, which throws for anything but an HTML element.
 */
function shadowRootOf(element: HTMLElement): ShadowRoot | null {
  return element.shadowRoot ?? browser.dom?.openOrClosedShadowRoot(element) ?? null;
}
