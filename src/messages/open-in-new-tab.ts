/** Sent by the content script to ask the service worker to open a link in a new tab. */
export type OpenInNewTabMessage = { type: "open-in-new-tab"; url: string };

export function isOpenInNewTabMessage(message: unknown): message is OpenInNewTabMessage {
  const m = message as Partial<OpenInNewTabMessage> | null;
  return m?.type === "open-in-new-tab" && typeof m.url === "string";
}
