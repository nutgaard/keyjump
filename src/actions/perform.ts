import type { OpenInNewTabMessage } from "@/src/messages/open-in-new-tab";

export type ActionOptions = { newTab: boolean };

/** Input types that are clicked rather than focused: toggles, buttons and pickers. */
const CLICKED_INPUT_TYPES = new Set(["checkbox", "radio", "button", "submit", "reset", "image", "file", "color"]);

/** Whether picking `target` focuses it (text-like inputs, textareas, contenteditable, selects, range inputs). */
function isFocusTarget(target: HTMLElement): boolean {
  if (target instanceof HTMLInputElement) return !CLICKED_INPUT_TYPES.has(target.type);
  return target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement || target.isContentEditable;
}

/** Dispatches the event sequence of a real click at the Target's centre. */
function click(target: HTMLElement): void {
  const rect = target.getBoundingClientRect();
  const init = {
    bubbles: true,
    cancelable: true,
    composed: true,
    view: window,
    clientX: rect.left + rect.width / 2,
    clientY: rect.top + rect.height / 2,
    screenX: window.screenX + rect.left + rect.width / 2,
    screenY: window.screenY + rect.top + rect.height / 2,
    button: 0,
  };
  const pointer = { ...init, pointerId: 1, pointerType: "mouse", isPrimary: true };

  target.dispatchEvent(new PointerEvent("pointerdown", { ...pointer, buttons: 1 }));
  target.dispatchEvent(new MouseEvent("mousedown", { ...init, buttons: 1, detail: 1 }));
  target.dispatchEvent(new PointerEvent("pointerup", { ...pointer, buttons: 0 }));
  target.dispatchEvent(new MouseEvent("mouseup", { ...init, buttons: 0, detail: 1 }));
  target.dispatchEvent(new MouseEvent("click", { ...init, buttons: 0, detail: 1 }));
}

/**
 * Performs a Target's Action. In the new-tab variant a link is opened in a new tab by the
 * service worker; otherwise form fields are focused and everything else is clicked.
 */
export function performAction(target: HTMLElement, { newTab }: ActionOptions): void {
  if (newTab && target instanceof HTMLAnchorElement && target.href) {
    const message: OpenInNewTabMessage = { type: "open-in-new-tab", url: target.href };
    void browser.runtime.sendMessage(message);
    return;
  }
  if (isFocusTarget(target)) target.focus();
  else click(target);
}
