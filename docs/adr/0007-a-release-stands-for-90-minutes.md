# A release stands for 90 minutes

Boiler Release (.164) holds every closing of its relay for at least 90 minutes, whether a
rung, a hand or a restart found it closed, then drops it once no rung asks for it
([CONTROLS.md](../../CONTROLS.md#shedding-is-not-the-same-as-making-heat)).

## Why

The heat pump turns free generation into heat; the boiler covers what it cannot, and each
ignition should buy a burn worth having. On 14 days of emoncms history, an ignition took about
14 minutes from Ready to heating (up to 38 from a hot boiler) and cost about 2 kWh net. Burns
cut off by the back-up heater dropping got about 25 minutes of heating and spent 15–40% of
their heat on overhead (feeds 549368 and 550718). 90 minutes gives 50–80 minutes of heating
and about 5% overhead.

## Rejected

- **Hold until the burn ends.** Overhead falls to 2–6%, but the boiler stops only at its own
  70 °C buffer target, and a full buffer kept the compressor off for 4–8 hours afterwards: the
  boiler displaced the heat pump.
- **Time the heating, not the release, from the furnace status.** Exact, but ignition is steady
  enough (10–20 minutes from Ready) that a fixed margin does as well without a second reading,
  and a timer from the release works with the bridge down.
- **Two hours.** Close to a full charge in mild weather, for overhead only a point or two lower.
- **Holding a release off during Shutdown Wait.** A hot restart costs about ten minutes more
  ignition; holding off costs the house up to an hour without heat while the back-up heater
  asks for it.
- **A shorter back-up heater delay on the Grant.** Releases the boiler sooner and more often,
  at the heat pump's expense. Left at 60 minutes until room temperatures are logged.

## Consequences

- Fuel the Fröling would burn charging the buffer above what the house needs is not burnt.
- In cold weather a short call can restart the boiler a few times a day; each start buys at
  least about 50 minutes of heating.
- .164 reads the boiler only for the status line and the exercise run's ignition record.
- The figures come from a small sample: 14 days, six burns that ended at the boiler's own target.
