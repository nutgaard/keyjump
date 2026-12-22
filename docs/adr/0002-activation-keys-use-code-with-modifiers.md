# Activation keys use `event.key` without modifiers and `event.code` with Ctrl, Alt or Meta

The spec (issue #1) says Activation keys are matched on `KeyboardEvent.key` with exact modifier state, as Key Jump does. That breaks combinations with modifiers: on macOS Option+J gives `key` "∆" (and Option+digit gives symbols), so the settings page showed "Option + ∆", and a combination synced from a Mac never matched on Windows or Linux, where Alt+J gives "j". Ctrl and Meta change `key` on some layouts too.

So the key part of an Activation key is:

- With no modifier, or Shift only: `event.key`, the character typed. `,` means "the key that types a comma" on any layout, which is what a user picking a plain key expects.
- With Ctrl, Alt or Meta held: the physical key from `event.code`, named independently of layout: `KeyJ` → "j", `Digit1` → "1", `Comma` → ",", other codes as themselves (`F5`, `ArrowUp`).

One function (`comboKey` in `src/hint-mode/combo-key.ts`) gives this name both when the settings page records a key and when Hint mode matches one, so the two always agree. The settings page shows such keys like their keycap: "Option + J" on macOS, "Alt + J" elsewhere.

## Consequences

- With a modifier, the physical key position counts, not its character: on AZERTY, Ctrl+A is recorded and matched as the key in the US "q" position, named "q". It is still the same key on every press and every synced machine, which is what matters for a shortcut.
- Stored combinations recorded with Ctrl, Alt or Meta by their character before this change (e.g. Option+J stored as "∆") can never match again; reading settings replaces them with the default key. Ones whose character equals the new name (Alt+J stored as "j" on Windows) are kept and keep working.
- Digits typed with a modifier held still do not count as a typed number.
