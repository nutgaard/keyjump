import { performAction } from "@/src/actions/perform";
import { HintRenderer } from "@/src/hints/renderer";
import { handleKey, initialState, type State } from "@/src/hint-mode/state-machine";
import { collectTargets } from "@/src/targets/collect";

export default defineContentScript({
  matches: ["http://*/*", "https://*/*"],
  main() {
    let state: State = initialState;
    let targets: HTMLElement[] = [];
    const renderer = new HintRenderer();

    const leaveHintMode = () => {
      renderer.clear();
      targets = [];
    };

    window.addEventListener(
      "keydown",
      (event) => {
        const result = handleKey(state, event, targets.length);
        state = result.state;
        if (result.handled) {
          event.preventDefault();
          event.stopImmediatePropagation();
        }

        switch (result.command?.type) {
          case "show-hints":
            targets = collectTargets();
            renderer.show(targets);
            break;
          case "filter":
            renderer.filter(result.command.typed);
            break;
          case "pick": {
            const target = targets[result.command.hint - 1];
            if (target) renderer.highlight(target);
            else renderer.clear();
            targets = [];
            if (target) performAction(target, { newTab: result.command.newTab });
            break;
          }
          case "exit":
            leaveHintMode();
            break;
        }
      },
      { capture: true },
    );
  },
});
