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

/**
 * How an element is a Target: by its markup (Key Jump's selectors, ARIA roles, `tabindex`, `onclick`),
 * or only by its own `cursor: pointer`. Undefined if it isn't a Target.
 */
type TargetKind = "markup" | "pointer";

function targetKind(element: Element): TargetKind | undefined {
  if (!(element instanceof HTMLElement || element instanceof SVGElement)) return undefined;
  if (
    element.matches(KEY_JUMP_SELECTOR) ||
    element.matches(JS_SELECTOR) ||
    (element.hasAttribute("tabindex") && element.tabIndex >= 0)
  ) {
    return "markup";
  }
  return hasOwnPointerCursor(element) ? "pointer" : undefined;
}

/** Whether the element sets `cursor: pointer` itself, rather than inheriting it from its parent. */
function hasOwnPointerCursor(element: Element): boolean {
  if (getComputedStyle(element).cursor !== "pointer") return false;
  const parent = parentAcrossShadow(element);
  return !parent || getComputedStyle(parent).cursor !== "pointer";
}

/** The element's parent, stepping out of a shadow root to its host. */
function parentAcrossShadow(element: Element): Element | null {
  const root = element.getRootNode();
  return element.parentElement ?? (root instanceof ShadowRoot ? root.host : null);
}

/**
 * Drops Targets nested inside another Target, so each clickable thing gets one Hint (e.g. a pointer icon
 * inside a button). A Target only by its pointer cursor doesn't swallow markup Targets inside it, so a
 * clickable card keeps Hints for its own links and buttons.
 */
function dropNested(targets: Map<Target, TargetKind>): Target[] {
  return [...targets].filter(([target, kind]) => {
    for (let ancestor = parentAcrossShadow(target); ancestor; ancestor = parentAcrossShadow(ancestor)) {
      const ancestorKind = targets.get(ancestor as Target);
      if (ancestorKind === "markup" || (ancestorKind === "pointer" && kind === "pointer")) return false;
    }
    return true;
  }).map(([target]) => target);
}

/** Returns the page's visible Targets in reading order, including those inside shadow roots at any depth. */
export function collectTargets(root: ParentNode = document): Target[] {
  const targets = new Map<Target, TargetKind>();
  for (const element of candidates(root)) {
    const kind = targetKind(element);
    // Visibility first, so an invisible Target (e.g. a `display: contents` wrapper) doesn't drop visible ones inside it.
    if (kind && isVisible(element)) targets.set(element as Target, kind);
  }
  return inReadingOrder(dropNested(targets));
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
