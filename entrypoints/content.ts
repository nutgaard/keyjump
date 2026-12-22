import { performAction } from "@/src/actions/perform";
import { HintRenderer } from "@/src/hints/renderer";
import { handleKey, initialState, type State } from "@/src/hint-mode/state-machine";
import { isTypingInFocusedElement } from "@/src/focus/typeable";
import { defaultSettings } from "@/src/settings/settings";
import { watchSettings } from "@/src/settings/storage";
import { collectTargets, type Target } from "@/src/targets/collect";

export default defineContentScript({
  matches: ["http://*/*", "https://*/*"],
  // Register the keydown listener before any page script, so the page never sees keys Hint mode handles.
  runAt: "document_start",
  main() {
    let state: State = initialState;
    let targets: Target[] = [];
    const renderer = new HintRenderer();
    // Defaults until the stored settings arrive; changes apply live, without reloading the tab.
    let settings = defaultSettings;
    watchSettings((next) => {
      settings = next;
    });

    const leaveHintMode = () => {
      renderer.clear();
      targets = [];
    };

    window.addEventListener(
      "keydown",
      (event) => {
        const input = {
          key: event.key,
          ctrlKey: event.ctrlKey,
          altKey: event.altKey,
          metaKey: event.metaKey,
          shiftKey: event.shiftKey,
          repeat: event.repeat,
          inTypeable: settings.ignoreWhileTyping && isTypingInFocusedElement(),
        };
        const result = handleKey(state, input, targets.length, settings);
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
