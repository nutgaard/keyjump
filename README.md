# keyjump

A Manifest V3 Chrome extension for keyboard navigation: press `,` and every link and button gets a numbered Hint; type the number to click it. See `GLOSSARY.md` for terms and `docs/adr/` for decisions.

## Development

Requires [Bun](https://bun.sh).

```sh
bun install                         # also runs `wxt prepare`
bunx playwright install chromium    # once, for the end-to-end tests
```

### Build and load unpacked

```sh
bun run build
```

Then open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and pick `.output/chrome-mv3`. After pulling changes, rebuild and click the reload icon on the extension card.

The manifest carries a fixed public `key`, so the extension ID is `daenhelkeagndnipkijfnajfimpdmmai` on every machine. That lets settings sync through Chrome sync. The matching private key is not committed; it is only needed to publish to the Web Store.

### Tests

```sh
bun run test        # Vitest: pure modules (the Hint mode state machine)
bun run test:e2e    # builds, then runs Playwright with the extension loaded against e2e/fixtures/
bun run typecheck
```
