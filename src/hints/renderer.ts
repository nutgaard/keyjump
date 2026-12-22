import type { HintSize, Theme } from "@/src/settings/settings";
import type { Target } from "@/src/targets/collect";

/** How Hints look, from the appearance settings. */
export type Appearance = { theme: Theme; hintSize: HintSize };

const HIGHLIGHT_MS = 250;

const DARK = `
  color: #f5f5f4;
  background: #292524;
  border-color: rgba(214, 211, 209, 0.35);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.6);
`;

// Theme and size are attributes on the host, so they can change while Hints are shown.
// `!important` inside a shadow root beats even `!important` page rules on the host,
// and resetting the host to initial values stops page styles from being inherited.
const STYLE = `
  :host { all: initial !important; }
  .hint {
    all: initial;
    position: fixed;
    z-index: 2147483647;
    box-sizing: border-box;
    min-width: 18px;
    padding: 2px 5px;
    font: 600 12px/14px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    font-variant-numeric: tabular-nums;
    text-align: center;
    white-space: nowrap;
    color: #1c1917;
    background: #fef9c3;
    border: 1px solid rgba(120, 113, 108, 0.45);
    border-radius: 6px;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.25);
    pointer-events: none;
    transition: opacity 120ms ease-out;
  }
  .hint.faded { opacity: 0.3; }
  .highlight {
    all: initial;
    position: fixed;
    z-index: 2147483647;
    box-sizing: border-box;
    border: 2px solid #f59e0b;
    border-radius: 4px;
    background: rgba(245, 158, 11, 0.2);
    pointer-events: none;
    animation: keyjump-flash ${HIGHLIGHT_MS}ms ease-out forwards;
  }
  @keyframes keyjump-flash {
    from { opacity: 1; }
    to { opacity: 0; }
  }
  :host([data-size="small"]) .hint {
    min-width: 15px;
    padding: 1px 4px;
    font-size: 10px;
    line-height: 12px;
    border-radius: 5px;
  }
  :host([data-size="large"]) .hint {
    min-width: 24px;
    padding: 3px 7px;
    font-size: 16px;
    line-height: 19px;
    border-radius: 8px;
  }
  :host([data-theme="dark"]) .hint {
    ${DARK}
  }
  @media (prefers-color-scheme: dark) {
    :host([data-theme="auto"]) .hint {
      ${DARK}
    }
  }
`;

/** Draws Hints over their Targets in one host element whose shadow root isolates them from page CSS. */
export class HintRenderer {
  private host: HTMLElement | undefined;
  private hints: { number: string; el: HTMLElement }[] = [];
  private highlightTimer: ReturnType<typeof setTimeout> | undefined;
  private appearance: Appearance;

  constructor(appearance: Appearance) {
    this.appearance = appearance;
  }

  /** Applies to the Hints shown now and to later ones. */
  setAppearance(appearance: Appearance): void {
    this.appearance = appearance;
    if (this.host) applyAppearance(this.host, appearance);
  }

  show(targets: Target[]): void {
    this.clear();
    const host = document.createElement("keyjump-hints");
    host.setAttribute("data-keyjump-hints", "");
    applyAppearance(host, this.appearance);
    const shadow = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = STYLE;
    shadow.append(style);

    targets.forEach((target, i) => {
      const number = String(i + 1);
      const rect = target.getBoundingClientRect();
      const el = document.createElement("div");
      el.className = "hint";
      el.textContent = number;
      // Clamped so a Target partly above or left of the viewport still gets an on-screen Hint.
      el.style.left = `${Math.max(0, rect.left)}px`;
      el.style.top = `${Math.max(0, rect.top)}px`;
      shadow.append(el);
      this.hints.push({ number, el });
    });

    document.documentElement.append(host);
    this.host = host;
  }

  filter(typed: string): void {
    for (const { number, el } of this.hints) el.classList.toggle("faded", !number.startsWith(typed));
  }

  /** Replaces the Hints with a brief highlight over the picked Target, then removes the overlay. */
  highlight(target: Target): void {
    const host = this.host;
    if (!host?.shadowRoot) return;
    for (const { el } of this.hints) el.remove();
    this.hints = [];

    const rect = target.getBoundingClientRect();
    const el = document.createElement("div");
    el.className = "highlight";
    el.style.left = `${rect.left}px`;
    el.style.top = `${rect.top}px`;
    el.style.width = `${rect.width}px`;
    el.style.height = `${rect.height}px`;
    host.shadowRoot.append(el);
    this.highlightTimer = setTimeout(() => this.clear(), HIGHLIGHT_MS);
  }

  clear(): void {
    clearTimeout(this.highlightTimer);
    this.highlightTimer = undefined;
    this.host?.remove();
    this.host = undefined;
    this.hints = [];
  }
}

function applyAppearance(host: HTMLElement, { theme, hintSize }: Appearance): void {
  host.dataset.theme = theme;
  host.dataset.size = hintSize;
}
