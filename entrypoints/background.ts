import { isOpenInNewTabMessage } from "@/src/messages/open-in-new-tab";

export default defineBackground(() => {
  browser.runtime.onMessage.addListener((message, sender) => {
    if (!isOpenInNewTabMessage(message)) return;
    const tab = sender.tab;
    // Placed right after the current tab. Whether it becomes active becomes a setting later.
    void browser.tabs.create({
      url: message.url,
      index: tab ? tab.index + 1 : undefined,
      openerTabId: tab?.id,
      windowId: tab?.windowId,
      active: true,
    });
  });
});
