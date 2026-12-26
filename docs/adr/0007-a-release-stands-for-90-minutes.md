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

Two hours was run on 20–22 December 2026 and compared with 90 minutes, 25 November–12 December
(feeds 549368–549373, 547216, 549394 and 550718):

| | 90 minutes | Two hours |
|---|---|---|
| Burns | 26 | 9 |
| Heating per burn | 74 min | 101 min |
| Burns the boiler ended first, at its own target | 0 | 5 |
| Buffer top when heating ended | 65 °C | 71 °C |
| Atrium below 20 °C when heating ended | 4 of 20 | 2 of 9 |

The last half hour gave about 17 kWh a burn, with the heat pump already idle for most of it, and
the rooms were no warmer for it. It also joined no calls: the 17 gaps between back-up heater
calls under the 90-minute hold were all 144 minutes or longer. The 100–120 minute gaps of
22–24 November came before any hold, after burns of mostly 20–27 minutes' heating.

## Rejected

- **Hold until the burn ends.** Overhead falls to 2–6%, but the boiler stops only at its own
  70 °C buffer target, and a full buffer kept the compressor off for 4–8 hours afterwards: the
  boiler displaced the heat pump.
- **Time the heating, not the release, from the furnace status.** Exact, but ignition is steady
  enough (10–20 minutes from Ready) that a fixed margin does as well without a second reading,
  and a timer from the release works with the bridge down.
- **Two hours.** Close to a full charge in mild weather, for overhead only a point or two lower,
  and the boiler displaces the heat pump for longer. Worth another look if a colder spell brings
  calls less than two hours apart under the 90-minute hold.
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
- The figures come from small samples: 14 days and six full-charge burns for the overhead, two
  days for the two-hour hold, and no burn starting below −4 °C. Fuel use could not be compared,
  since the buffer immersions gave about 70 kWh a day less in the two-hour period.
