# keyjump

A Chrome extension for keyboard navigation: press an activation key, and every clickable thing on screen gets a numbered hint; type the number to act on it.

## Language

**Target**:
An element on the page that can receive a Hint: a link, button, form field, or anything else the user could click or type into.
_Avoid_: Clickable, link (when meaning any target)

**Hint**:
The numbered label drawn next to a Target while Hint mode is active.
_Avoid_: Label, badge, marker

**Hint mode**:
The state of a tab between pressing an Activation key and either performing an Action or cancelling.
_Avoid_: Jump mode, overlay

**Activation key**:
The key that enters Hint mode (`,` by default).
_Avoid_: Shortcut, hotkey

**New-tab activation key**:
The key that enters Hint mode with links opening in a new tab (`.` by default). A variant of Hint mode, not a separate mode.

**Pick**:
Settling on one Hint, either automatically once the typed number cannot grow into another Hint's number, or by pressing Enter. Picking a Hint performs its Action.
_Avoid_: Trigger, select, fire, choose

**Action**:
What happens to a Target when its Hint is picked: it is focused (form fields), opened in a new tab (links, via the New-tab activation key), or clicked (everything else).
_Avoid_: Trigger

**Excluded site**:
A hostname, including its subdomains, where the Activation keys are ignored so the page keeps its own use of them.
_Avoid_: Disabled site, blocklist, ignored site
