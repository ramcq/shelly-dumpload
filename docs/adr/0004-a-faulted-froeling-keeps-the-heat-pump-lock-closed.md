# A faulted Fröling keeps the heat pump lock closed

In shortage, Heat Pump Enable (.209) keeps its relay closed while the Fröling reports a fault,
read live from `dbus-froeling`. The relay means "open = shortage, and the biomass can take
the heat"; followers read it unchanged.

## Why

The lock exists to hand the heat load to the biomass. With the boiler faulted in a cold spell,
locking leaves the house unheated until the battery reaches 90%, and running the heat pump on
the generator is the lesser cost.

## Rejected

- **Each follower reads the Fröling and ignores the lock.** Same behaviour, a subscription and
  a special case on every follower, and the relay would no longer say whether the heat pump
  runs ([ADR 0001](0001-the-heating-side-follows-the-heat-pump-lock.md)).
- **A manual override** (stop .209's script, set its relay). It works, but needs someone to
  notice the fault, act before shortage, and remember to undo it; a reboot restarts the script.
- **Treating an unreadable boiler as faulted.** It would run the heat pump on diesel whenever
  the bridge drops.

## Consequences

- While the Fröling is faulted the followers see no shortage: the DHW immersions follow their
  time switch on the generator, .164 does not release, .123 opens no shortage DHW windows.
- .209 holds two more subscriptions (seven).
- Clearing the fault mid-shortage opens the lock at once, and .164's 30 minutes start from
  there.
- Inverter overload overrides it: above 13 kW the lock opens even with the Fröling faulted
  ([ADR 0005](0005-inverter-overload-opens-the-heat-pump-lock.md)).
