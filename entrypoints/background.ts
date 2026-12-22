import { isOpenInNewTabMessage } from "@/src/messages/open-in-new-tab";
import { loadSettings } from "@/src/settings/storage";
import { installToolbar } from "@/src/excluded-sites/toolbar";

export default defineBackground(() => {
  browser.runtime.onMessage.addListener((message, sender) => {
    if (!isOpenInNewTabMessage(message)) return;
    const tab = sender.tab;
    // Placed right after the current tab; settings are read per message so changes apply at once.
    void loadSettings().then((settings) =>
      browser.tabs.create({
        url: message.url,
        index: tab ? tab.index + 1 : undefined,
        openerTabId: tab?.id,
        windowId: tab?.windowId,
        active: settings.newTabActive,
      }),
    );
  });

  installToolbar();
});
