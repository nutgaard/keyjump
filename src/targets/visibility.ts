/**
 * Whether a Target can be seen: its box intersects the viewport, and neither it nor an ancestor
 * has `display: none`, `visibility: hidden`, `opacity: 0`, or is a zero-size box that clips its overflow.
 */
export function isVisible(element: Element): boolean {
  if (!intersectsViewport(element.getBoundingClientRect())) return false;
  if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
  return !hasZeroSizeClippingAncestor(element);
}

function intersectsViewport(rect: DOMRect): boolean {
  const { innerWidth, innerHeight } = window;
  return rect.bottom > 0 && rect.right > 0 && rect.top < innerHeight && rect.left < innerWidth;
}

function hasZeroSizeClippingAncestor(element: Element): boolean {
  for (let el: Element | null = element; el; el = parentInFlatTree(el)) {
    if (el === document.documentElement || el === document.body) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) continue;
    const style = getComputedStyle(el);
    const clipsX = rect.width === 0 && style.overflowX !== "visible";
    const clipsY = rect.height === 0 && style.overflowY !== "visible";
    if (clipsX || clipsY) return true;
  }
  return false;
}

/** The parent element, stepping out of shadow roots to their host. */
function parentInFlatTree(element: Element): Element | null {
  if (element.parentElement) return element.parentElement;
  const root = element.getRootNode();
  return root instanceof ShadowRoot ? root.host : null;
}
