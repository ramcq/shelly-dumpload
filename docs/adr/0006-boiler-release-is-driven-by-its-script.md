# Boiler Release is driven by its script, not by `follow`

Boiler Release (.164) is `detached` with `initial_state: "off"`. The script closes the
relay on the Grant's back-up heater input and holds it for the minimum on time
([CONTROLS.md](../../CONTROLS.md#shedding-is-not-the-same-as-making-heat)).

## Why

With `follow`, the relay opens in hardware the moment the back-up heater drops, and the script
can only close it again afterwards. Nothing documents whether the Fröling ignores a contact open
for under a second, and an open contact starts its shutdown procedure (Lambdatronic H 3200 –
T4e service handbook, B1820023 §2, KM-14, p. 10). The hold exists to stop that shutdown, so it
cannot depend on the boiler ignoring a blip.

## Rejected

- **Keep `follow` and close the relay again from the input event.** Leaves the blip, once per
  back-up heater cycle, which is when a burn is in progress.
- **Test whether the Fröling ignores a short opening.** Needs a deliberate opening during a burn
  on live plant, and the answer could change with firmware or a parameter.
- **`follow` at boot, `detached` while the script runs.** `in_mode` is stored config; no
  setting lasts only until the next reboot.

## Consequences

- While the script is not running, the back-up heater does not release the boiler. At boot
  the relay is open until the script starts, a few seconds later.
- Every rung goes through the script, the back-up heater included.
- On .164 (firmware 2.2.0) `Switch.SetConfig` rejects `initial_state: "match_input"` with
  `detached` as an invalid combination, so the
  back-up heater cannot release the boiler at boot without the script.
