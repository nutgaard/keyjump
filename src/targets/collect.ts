import { inReadingOrder } from "./reading-order";
import { isVisible } from "./visibility";

/** Key Jump's Targets: links, enabled form controls and contenteditable elements. */
const KEY_JUMP_SELECTOR = [
  "a[href]",
  'input:not([type="hidden" i]):enabled',
  "textarea:enabled",
  "select:enabled",
  "button:enabled",
  '[contenteditable]:not([contenteditable="false" i])',
].join(", ");

/** ARIA roles of widgets a user clicks to interact with. */
const INTERACTIVE_ROLES = [
  "button",
  "link",
  "checkbox",
  "radio",
  "tab",
  "menuitem",
  "menuitemcheckbox",
  "menuitemradio",
  "option",
  "switch",
  "combobox",
  "treeitem",
  "gridcell",
  "slider",
  "spinbutton",
  "textbox",
  "searchbox",
];

/** Targets clickable only through JavaScript, recognisable from markup alone. */
const JS_SELECTOR = [...INTERACTIVE_ROLES.map((role) => `[role~="${role}" i]`), "[onclick]"].join(", ");

/** A Target: an HTML element, or an SVG element such as an SVG link. */
export type Target = HTMLElement | SVGElement;

/** Whether `element` is a Target. */
function isTarget(element: Element): element is Target {
  if (!(element instanceof HTMLElement || element instanceof SVGElement)) return false;
  return (
    element.matches(KEY_JUMP_SELECTOR) ||
    element.matches(JS_SELECTOR) ||
    (element.hasAttribute("tabindex") && element.tabIndex >= 0) ||
    getComputedStyle(element).cursor === "pointer"
  );
}

/** The element's parent, stepping out of a shadow root to its host. */
function parentAcrossShadow(element: Element): Element | null {
  const root = element.getRootNode();
  return element.parentElement ?? (root instanceof ShadowRoot ? root.host : null);
}

/** Drops Targets nested inside another Target, so each clickable thing gets one Hint. */
function dropNested(targets: Target[]): Target[] {
  const set = new Set<Element>(targets);
  return targets.filter((target) => {
    for (let ancestor = parentAcrossShadow(target); ancestor; ancestor = parentAcrossShadow(ancestor)) {
      if (set.has(ancestor)) return false;
    }
    return true;
  });
}

/** Returns the page's visible Targets in reading order, including those inside shadow roots at any depth. */
export function collectTargets(root: ParentNode = document): Target[] {
  return inReadingOrder(dropNested(candidates(root).filter(isTarget)).filter(isVisible));
}

/** Every element under `root`, descending into open and closed shadow roots, in DOM order. */
function candidates(root: ParentNode): Element[] {
  const elements: Element[] = [];
  for (const element of root.querySelectorAll("*")) {
    elements.push(element);
    // Only HTML elements can host a shadow root, and `openOrClosedShadowRoot` throws for others (e.g. SVG).
    if (!(element instanceof HTMLElement)) continue;
    const shadow = shadowRootOf(element);
    if (shadow) elements.push(...candidates(shadow));
  }
  return elements;
}

/**
 * The element's shadow root, open or closed. Closed roots are reachable only through the extension-only
 * `dom` API, which throws for anything but an HTML element.
 */
function shadowRootOf(element: HTMLElement): ShadowRoot | null {
  return element.shadowRoot ?? browser.dom?.openOrClosedShadowRoot(element) ?? null;
}
