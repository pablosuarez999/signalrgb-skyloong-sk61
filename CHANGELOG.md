# Changelog

## 0.3.0

- Initialize the keyboard and submit its first RGB frame directly in Initialize,
  after the native two-second delay; startup no longer waits for Render.
- Add the manufacturer's post-mode-change ping before configuring RAM mappings.
- Show a configurable soft startup color while the Canvas has not yet supplied
  its first non-black frame, then respect all normal effect output.
- Recover normally if the initial frame submission fails.
- Extend tests for startup without Render and startup-color behavior.

## 0.2.0

- Use native brightness ranges: global 0–20 and per-key 0–100.
- Validate full USB response length and CRC16 before accepting a reply.
- Recover from rejected RGB update/commit acknowledgements as well as timeouts.
- Wait two seconds for keyboard startup, matching the manufacturer's driver.
- Only restore base mode after this plugin has configured the verified model.
- Validate fixed-color input and fall back to red for malformed values.
- Expand protocol and recovery tests and document screen-capture placement.

## 0.1.0

- First experimental release for internal model 656801884.
- Live RGB, automatic Fn mappings, USB retries and scheduled recovery.
