# Rewrite from scratch instead of forking Key Jump

This extension is modelled on [Key Jump](https://github.com/KennethSundqvist/key-jump-browser-extension), but shares no code with it. Key Jump is Manifest V2 (which Chrome no longer runs), its code quality is too poor to build on, and no license was found that would permit reuse. We use it only as a behavioural reference: default keys, Hint picking rules, and which Actions apply to which Targets.

## Consequences

- Where this extension deviates from Key Jump's behaviour (reading-order numbering, shadow DOM support, Targets that are clickable only through JS, full pointer/mouse event sequence on click), it is deliberate, not a porting bug.
- Iframes are not supported, matching Key Jump.
