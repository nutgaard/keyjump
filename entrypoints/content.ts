import { performAction } from "@/src/actions/perform";
import { HintRenderer } from "@/src/hints/renderer";
import { handleKey, handleRenumber, initialState, toKeyInput, type Result, type State } from "@/src/hint-mode/state-machine";
import { isTypingInFocusedElement } from "@/src/focus/typeable";
import { defaultSettings } from "@/src/settings/settings";
import { watchSettings } from "@/src/settings/storage";
import { isExcluded } from "@/src/excluded-sites/matcher";
import { collectTargets, type Target } from "@/src/targets/collect";

export default defineContentScript({
  matches: ["http://*/*", "https://*/*"],
  // Register the keydown listener before any page script, so the page never sees keys Hint mode handles.
  runAt: "document_start",
  main() {
    let state: State = initialState;
    let targets: Target[] = [];
    // Defaults until the stored settings arrive; changes apply live, without reloading the tab.
    let settings = defaultSettings;
    // Until then keys pass through, so an Excluded site never sees Hint mode on load.
    let settingsLoaded = false;
    const renderer = new HintRenderer(settings);
    const leaveHintMode = () => {
      renderer.clear();
      targets = [];
    };

    /** Moves to the result's state and carries out its command. */
    const apply = (result: Result) => {
      state = result.state;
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
    };

    // On an Excluded site the Activation keys pass through to the page.
    const excluded = () => isExcluded(location.hostname, settings.excludedSites);
    watchSettings((next) => {
      settings = next;
      if (!settingsLoaded && import.meta.env.MODE === "e2e") {
        // E2E builds only: tells tests that keys are handled from now on.
        document.documentElement.dataset.keyjumpReady = "";
      }
      settingsLoaded = true;
      renderer.setAppearance(settings);
      if (excluded() && state.kind === "active") {
        state = initialState;
        leaveHintMode();
      }
    });

    // Collects Targets again and renumbers them; the typed number is kept, Picked or dropped as the
    // new Hint count allows.
    let renumberQueued = false;
    const renumber = () => {
      renumberQueued = false;
      if (state.kind !== "active") return;
      targets = collectTargets();
      renderer.show(targets);
      apply(handleRenumber(state, targets.length, settings));
    };
    const queueRenumber = () => {
      if (state.kind !== "active" || renumberQueued) return;
      renumberQueued = true;
      requestAnimationFrame(renumber);
    };
    // Capture phase so scrolling inside any scrollable element also renumbers.
    window.addEventListener("scroll", queueRenumber, { capture: true, passive: true });
    window.addEventListener("resize", queueRenumber);
    window.addEventListener("popstate", queueRenumber);
    window.addEventListener("hashchange", queueRenumber);
    // Also catches pushState/replaceState, which fire no event the content script can see otherwise.
    window.navigation?.addEventListener("currententrychange", queueRenumber);

    window.addEventListener(
      "keydown",
      (event) => {
        if (!settingsLoaded || excluded()) return;
        const input = toKeyInput(event, settings.ignoreWhileTyping && isTypingInFocusedElement());
        const result = handleKey(state, input, targets.length, settings);
        if (result.handled) {
          event.preventDefault();
          event.stopImmediatePropagation();
        }
        apply(result);
      },
      { capture: true },
    );
  },
});
