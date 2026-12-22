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

/** Whether `element` is a Target. */
function isTarget(element: Element): element is HTMLElement {
  if (!(element instanceof HTMLElement)) return false;
  return (
    element.matches(KEY_JUMP_SELECTOR) ||
    element.matches(JS_SELECTOR) ||
    (element.hasAttribute("tabindex") && element.tabIndex >= 0) ||
    getComputedStyle(element).cursor === "pointer"
  );
}

/** Drops Targets nested inside another Target, so each clickable thing gets one Hint. */
function dropNested(targets: HTMLElement[]): HTMLElement[] {
  const set = new Set<Element>(targets);
  return targets.filter((target) => {
    for (let ancestor = target.parentElement; ancestor; ancestor = ancestor.parentElement) {
      if (set.has(ancestor)) return false;
    }
    return true;
  });
}

/** Returns the page's visible Targets in reading order. */
export function collectTargets(root: ParentNode = document): HTMLElement[] {
  return inReadingOrder(dropNested(Array.from(root.querySelectorAll("*")).filter(isTarget)).filter(isVisible));
}
