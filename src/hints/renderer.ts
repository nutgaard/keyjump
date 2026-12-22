const STYLE = `
  :host { all: initial; }
  .hint {
    position: fixed;
    z-index: 2147483647;
    padding: 1px 4px;
    font: bold 12px/1.2 ui-monospace, monospace;
    color: #fff;
    background: #1f2937;
    border-radius: 3px;
    pointer-events: none;
  }
  .hint[hidden] { display: none; }
`;

/** Draws Hints over their Targets in one host element whose shadow root isolates them from page CSS. */
export class HintRenderer {
  private host: HTMLElement | undefined;
  private hints: { number: string; el: HTMLElement }[] = [];

  show(targets: HTMLElement[]): void {
    this.clear();
    const host = document.createElement("keyjump-hints");
    host.setAttribute("data-keyjump-hints", "");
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
      el.style.left = `${rect.left}px`;
      el.style.top = `${rect.top}px`;
      shadow.append(el);
      this.hints.push({ number, el });
    });

    document.documentElement.append(host);
    this.host = host;
  }

  filter(typed: string): void {
    for (const { number, el } of this.hints) el.hidden = !number.startsWith(typed);
  }

  clear(): void {
    this.host?.remove();
    this.host = undefined;
    this.hints = [];
  }
}
