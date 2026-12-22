import type { OpenInNewTabMessage } from "@/src/messages/open-in-new-tab";

export type ActionOptions = { newTab: boolean };

/**
 * Performs a Target's Action. In the new-tab variant a link is opened in a new tab by the
 * service worker; every other Target (and every Target in the normal variant) is clicked.
 */
export function performAction(target: HTMLElement, { newTab }: ActionOptions): void {
  if (newTab && target instanceof HTMLAnchorElement && target.href) {
    const message: OpenInNewTabMessage = { type: "open-in-new-tab", url: target.href };
    void browser.runtime.sendMessage(message);
    return;
  }
  target.click();
}
