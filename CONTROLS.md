# Muttonhall Control Strategy

How the site behaves as a system: when surplus is dumped, when the heat pump may run, when
the biomass is released, and how hot water is made. Which document owns what is in
[README.md](README.md)'s table. What is running on a device is `Script.List` on the device.

---

## Shortage

There is one system state, **shortage**, computed on Heat Pump Enable (.209) from three
readings:

| Term | |
|---|---|
| VE.Bus not Inverting (9), or unknown | Shortage, whatever the latch says |
| SOC at or below **40%** | Latch on |
| SOC at or above **90%** | Latch off |
| Between the two | The latch holds |
| Latch never resolved since the script started | Shortage, until generation exceeds **500 W** |
| No reading yet, within five minutes of starting | No action either way |

Neither the Cerbo nor a Shelly script keeps history, so nothing here uses averages or
forecasts. SOC is the integral of generation minus consumption, so it already carries the
energy balance.

**Why a latch.** The loads shortage sheds are the loads that move SOC. Without a latch the
system would shed at 40%, recover to 41% on the load it dropped, un-shed, and be back at 40%
a quarter of an hour later: at 1.5 kW of hydro against a 3 kW heat pump, a 40-minute cycle
all day. Hence the wide band.

**Why 40%.** Ten points above the 30% low-SOC warning and twenty above the generator's 20%
autostart, about two hours at a realistic deficit. Shedding there leaves the battery room for
household loads no script controls, and time for the biomass (10–15 minutes to make heat)
before either is reached.

**Why 90%.** The generator stops charging at 80%, so above 90% the battery cannot have got
there on diesel.

**Why VE.Bus state rather than the generator service.** State 9 is the only state in which
the system runs normally off-grid. Anything else (a generator on either AC input, a fault,
passthrough, external control) means consumption should come down. It is the gate the dump
loads already used, and it needs no generator condition codes. In the logs, two failed
generator starts held the start relay closed for over an hour with no AC input; VE.Bus stayed
Inverting, correctly.

VE.Bus sits outside the latch, so a generator run that ends mid-band returns the system to
whatever the latch said, rather than holding the heat pump locked until 90%.

**The latch lives in RAM and starts unresolved.** A reboot or a redeploy between the
thresholds cannot know which way the battery was going, so .209 assumes shortage until it sees
more than 500 W of hydro or solar. A mid-band battery with no renewable generation is what a
degraded system looks like between generator runs, when VE.Bus is back to Inverting and nothing
else would catch it. The relay contact is not read back: on a reboot it holds only
`initial_state`, and a redeploy is chosen, so the same rule serves both.

**There are no dwell timers.** A year of logged SOC replayed against these thresholds gives
under five relay operations a day. VE.Bus does not chatter either: 31 excursions in 184
days, median 12 minutes.

**The startup grace.** A controller polls before MQTT has connected, so a missing VE.Bus
reading is ignored for five minutes after start; otherwise every redeploy would lock the heat
pump for a second or two. Five minutes covers a Cerbo cold boot after a site outage (about
2.5 minutes to MQTT). The grace ends at the first reading and does not return after a broker
drop. Like every interval a script times, it is measured on uptime, not the wall clock:
[ADR 0003](docs/adr/0003-elapsed-time-is-measured-against-uptime.md).

### Inverter overload

| Inverter output | .209 |
|---|---|
| Above **13 kW** | Opens the lock on the message, whatever the latch or the Fröling says |
| Plus **7.5 kW** at or above 13 kW | Does not close the lock |

**Overload opens the lock.** An overload trips the Quattros within about a minute, and the
generator's overload start cannot prevent it ([POWER.md](POWER.md#inverter-capacity)). The
heat pump, up to 7.5 kW, is the largest load the scripts can shed, so .209 sheds it at the
same 13 kW as the DHW immersions, which also follow the lock.

**Every close has room for the heat pump.** .209 closes the lock only when output plus 7.5 kW
is under 13 kW, as an immersion enables only with room for its 2.7 kW. That covers the end of
an overload, a VE.Bus reset after a trip, a generator stopping and SOC reaching 90%: each
would otherwise put the heat pump straight back onto a loaded inverter. 7.5 kW is its highest
measured draw, so the check errs on holding off. A running heat pump is never shed by it.

**Above the Fröling, outside the latch.** A faulted Fröling costs heat; a tripped inverter
costs everything, the Fröling's supply included. An overload lasts as long as the house load,
so it does not set the latch. The decision:
[ADR 0005](docs/adr/0005-inverter-overload-opens-the-heat-pump-lock.md).

**To the followers it is shortage.** Each opening sheds the DHW immersions and starts .123's
entry window, and a hold past 30 minutes releases the biomass.

### Shedding is not the same as making heat

| Action | Condition |
|---|---|
| Lock the heat pump, shed the DHW immersions and their time switch | Shortage, immediately |
| Release the biomass | The lock open for **30 minutes** |

Shedding is instant and reversible; lighting a boiler is not. Thirty minutes clears the
fortnightly generator test run (20 minutes minimum, 22.6 in practice) and other transients:
a brief passthrough, a fault that clears, an overload start, or a .209 restart assuming
shortage until it sees generation. A battery shortage waits too; at 40% the generator's 20%
autostart is still about two hours away.

### A faulted Fröling keeps the heat pump running

| Fröling | The lock in shortage |
|---|---|
| **Faulted**, read live | Stays closed: the heat pump runs, on battery and on the generator, unless the inverter is overloaded |
| Anything else, or the bridge down | Opens as above |

Faulted is any FAULT or ERROR furnace status, or Ignition Fault; the codes are in
`config.froeling`. Error Remedy (66) is not faulted: the boiler is retrying, and a release may
still make heat.

**Why.** The lock hands the heat load from the heat pump to the biomass. A faulted boiler
cannot take it, so locking leaves the house unheated, and a heat pump on diesel is the lesser
cost. The cost is longer generator runs, and the DHW immersions following their time switch
on the generator, since the followers see no shortage.

**Only a fault read live counts.** A code held with the bridge down, a bridge gone from the
Cerbo, or no code since a broker drop, leaves the lock as usual: an unknown boiler is no
reason to run the heat pump on diesel. .123 takes the opposite default with the bridge down,
because being wrong there costs a cool cylinder; here it costs a generator run.

**The followers see no shortage.** .164 does not release a boiler that cannot burn, .123's
windows stay shut (heat pump heat does not reach the 60 °C guard), and the immersions keep
their own gates. Why .209 holds its relay rather than each follower reading the Fröling:
[ADR 0004](docs/adr/0004-a-faulted-froeling-keeps-the-heat-pump-lock-closed.md).

**A fault cleared mid-shortage opens the lock at once.** .164's 30 minutes start then, so the
house goes about 45 minutes with neither the heat pump nor the boiler. Clearing a fault
means someone is on site.

---

## Who decides, and how the decision travels

**.209 decides shortage and acts on it with its own relay,** which is the Grant's heat pump
lock. Everything else follows that relay over MQTT
(`shelly1minig3-d885ac0a3668/status/switch:0`): closed means the heat pump runs, open means
shortage with a Fröling that is not faulted. The 30/90/500 numbers exist only on .209. Why
followers read the lock rather than computing shortage themselves:
[ADR 0001](docs/adr/0001-the-heating-side-follows-the-heat-pump-lock.md).

| Follower | Does while the lock is open |
|---|---|
| DHW immersions (.88 .90 .91 .100) | Shed, time switch included |
| Boiler Release (.164) | Releases the boiler after 30 minutes |
| DHW Enable (.123) | Opens DHW windows on the shortage slots |

Manual override: stop .209's script, then set its relay. A running script re-asserts the latch
within one 30-second poll.

**.209 runs the same file as the immersions** (`soc-relay-controller.js`), since they share
the MQTT, keepalive and SOC code. A table row keyed on the device ID gives .209 the shortage
role and drops the dump-load gates. A device not in the table runs nothing, so a misdirected
deploy leaves the relay in its unscripted behaviour.

**Followers ask for the lock at startup** by publishing `status_update` to .209's command
topic, and keep asking until it answers. A lock never heard from sheds nothing: an undeployed
or unreachable .209 costs the immersions their shortage shed and nothing else.

**A broker drop keeps the lock.** Silence is not .209 saying the battery recovered, and
forgetting the lock would shed four immersions on a blip. Readings that may have changed
unseen are cleared instead: a cleared VE.Bus state sheds, a cleared time switch stops asking,
a cleared back-up heater opens no DHW windows.

---

## What each actuator does

| Actuator | Rule |
|---|---|
| Heat Pump Enable (.209) | Open on inverter overload; otherwise closed unless in shortage, closed while the Fröling is faulted; closes only with 7.5 kW of headroom |
| DHW immersions (`soc-relay-controller.js`) | Shed while the lock is open, time switch included; otherwise the time switch, **or** an immersion slot, **or** their SOC bands |
| Buffer immersions (`surplus-dump-controller.js`) | Surplus tracking across three constant stages and the dimmer |
| Boiler Release (.164) | The back-up heater, **or** DHW demand, **or** the lock open 30 minutes, **or** the exercise slot |
| DHW Enable (.123) | The time clock, unconditionally; **or** a DHW window, in shortage or while the back-up heater is on |

**The back-up heater stays independent of shortage.** The biomass and the heat pump are
inverses only on the shortage term. The back-up heater is the winter bivalent: at −1 °C the
biomass supplements a heat pump that is still running.

**The boiler needs no burn scheduling.** It has its own 70 °C buffer target, so a release with
nothing to do costs nothing. Left to that target, a burn heats for about 2½ hours (67–251
minutes measured) at about 40 kW, about 87 kWh, part to the house as it goes and the rest
into the buffer: 1500 L from 47 to 77 °C is about 52 kWh.

**The heat pump makes the heat; the biomass keeps the house comfortable.** The heat pump turns
free generation into heat, so it should run whenever it can. The boiler is released when the
heat pump falls short, and each release should buy a burn worth its ignition.

**A release lasts at least 90 minutes.** Every release is a full ignition: about 14 minutes
from Ready to heating, up to 38 from a boiler still hot in Shutdown Wait, and about 2 kWh net
per ignition before the unmeasured ignition charge. In emoncms (feeds 549368 and 550718,
11–25 Nov 2026) the Grant dropped its back-up heater as its flow reached target, 35–55
minutes into a release, which left burns about 25 minutes of heating with 15–40% of their heat
spent on overhead. 90 minutes from the release gives
50–80 minutes of heating and about 5% overhead
([ADR 0007](docs/adr/0007-a-release-stands-for-90-minutes.md)).

- The hold counts from the relay closing, so it reads nothing from the boiler and works with
  the bridge down. A relay closed by hand, or found closed when the script starts, is held
  the same, so a redeploy during a burn does not cut it short.
- A fuel bed left by a dropped release burns out in Shutdown Wait. On the same emoncms
  history its heat, about 6 kWh, reached the buffer: dropping a release loses no heat, only
  the next ignition.
- .123's back-up heater windows follow the back-up heater, not the release.

**.164 drives its relay from its input, not by `follow`.** A `follow` relay opens in hardware the
moment the Grant drops the back-up heater, before the script could hold it, and the Fröling
starts its shutdown on an open contact (Lambdatronic H 3200 – T4e service handbook,
B1820023 §2, KM-14, p. 10): [ADR 0006](docs/adr/0006-boiler-release-is-driven-by-its-script.md).

**The lock sheds the immersions on a generator run too,** even when the time switch is
calling. The cost is up to 2.7 kW less load on a genset that is running anyway.

**The lead relay (.90) briefly fights the shed.** It is `follow`, so the time switch closes it
in hardware and the script turns it off within one poll. A `Switch.Set` overrides `follow`
until the next input edge, so it stays off for the rest of that period: at most 30 seconds of
one immersion, twice a day, in shortage. In return the time switch still makes hot water with
no script running.

---

## Dump loads together

What each script does on its own is in [README.md](README.md).

**Each surplus stage holds its position for two minutes, either way.** The allocator budgets
a stage at its nominal power, so a stage must stay put long enough to be measured. A longer
hold keeps stages on after the surplus has gone, which drains the battery below the 97%
target, and then keeps them off while it recharges. Below `minSurplus` (100 W available, with
the dumps' own draw added back) every stage goes off regardless, since that means the battery
is carrying the dumps.

**An EVCS in Auto with a car is left headroom to start and to climb.** It starts only once it
sees its 6 A minimum as surplus, and steps up only on surplus it can see, while the dumps take
every watt not held back. So the surplus controller holds back the 6 A minimum, less what the
EVCS already draws, since that is already house load. This covers the ramp, when it reports
Charging before its draw appears. Past the minimum it holds back one 2 A step at a time, not
the 32 A ceiling, because a car may charge slower than that. Above target SOC it tracks
surplus rather than dumping to the inverter limit: that discharges the battery, which the
EVCS reads as no surplus at all. Connected (1) is left out: in Auto a car waiting for
surplus reports Waiting for sun, so Connected is a car not asking for charge, which would
hold the headroom and suppress the high-SOC dump for nothing.

**The EVCS's own SoC settings must fit around the dumps and the generator.** Its start SoC
must be below the surplus controller's 97% target, or the dumps hold SoC there and the EVCS
waits at Low SOC forever. Below the start SoC the battery comes first. Between it and 97% the
car comes before topping up the battery, and the dumps get what is left only from 97%. Its
off-grid stop SoC must be above the generator's 20% autostart, so the car never starts the
generator. The values live on the EVCS.

**Overload risk, still open.** The surplus controller limits its own loads' inverter
contribution, and each DHW immersion has a generation gate and a headroom check, but nothing
arbitrates between them. If several dump loads are on and generation drops away (a hydro
trip), load can exceed inverter capacity until the loads shed on SOC or on overload. The heat
pump is not gated on surplus but is up to 7.5 kW of the house load the calculation starts
from. Household loads that no script controls can still exceed the inverter on their own.

**The immersions come back one tank at a time.** SOC crossing four thresholds a point apart
staggers the immersions, but above 96% all four are satisfied at once. The lock closing, or
the time switch turning on, would then switch every immersion on in the same instant, each
headroom check blind to the others: up to 10.8 kW. So on those two edges each relay holds off
enabling for its `pollOffset`, then checks again:

| Tank | Offset |
|---|---|
| Left (.88, .90) | 0 s |
| Right (.91) | 10 s |
| Annex (.100) | 20 s |

The two left elements share an offset because the top one rarely calls, so the pair is one
2.7 kW load in practice. Left at 0 s keeps the click when the time switch closes. Shedding
(the lock opening, the time switch turning off) never waits. Starting several scripts at once
is not staggered, so deploy them one at a time.

---

## Immersion slots

**Each cylinder has two hours in every six,** whatever its SOC band says, one cylinder at a time:

| Cylinder | Slots at |
|---|---|
| Annex (.100) | 00:00, 06:00, 12:00, 18:00 |
| Right (.91) | 02:00, 08:00, 14:00, 20:00 |
| Left, bottom element (.90) | 04:00, 10:00, 16:00, 22:00 |

The SOC bands alone heat water only near a full battery, so a few hours of heavy load below 94%
leave the cylinders cold. A slot gives up to 5.4 kWh, about 21 kWh a day per cylinder, and the
immersion's thermostat ends the draw when the water is hot. The decision:
[ADR 0008](docs/adr/0008-hot-water-is-made-in-rolling-slots.md).

- **Surplus stays with the SOC bands.** They run alongside the slots, so no slot is placed or
  lengthened to catch solar.
- **The lock is the only SOC floor.** Shortage sheds a slot like any other load, so slots draw
  on the battery down to 40%. A lock never heard from opens no slot, since nothing else would
  stop one; the time switch and the bands still work.
- **The clock is the device's own,** synchronised over the internet, so slots survive a reboot
  with nothing stored. A device that has not synchronised since boot runs no slot.
- **The time switch is the override.** It asks for all four immersions at once and is left off
  otherwise. It runs from the mains frequency, which varies off grid, so it does not keep time.
- **The left cylinder's top element has no slot.** The bottom one heats the whole cylinder, so
  the top one rarely calls.

---

## DHW

**DHW demand** asks for hot water; **DHW enable** permits heat to move from the buffer into
the cylinders. The three cylinder thermostats decide whether anything moves, so nothing here
senses cylinder temperature.

DHW Enable (.123) closes when **either**:

- **The time clock is on.** Unconditionally, with nothing read over MQTT, so it works with the
  Cerbo down. Normally the clock is off; it exists to be switched to timed or on and make hot
  water with the biomass.
- **A DHW window is open.** In shortage the heat pump is locked and the immersions are shed,
  so the buffer is the only route to hot water. While the back-up heater is on, the house
  needs more heat than the heat pump gives.

**Shortage windows are one hour in six:** 05:00, 11:00, 17:00 and 23:00, plus one from the
first time the guard passes in a shortage, so that a shortage starting at 07:30 does not wait
until 11:00.
Fixed times survive a reboot with nothing stored. A partial charge resumes six hours later.

**The entry window waits for the heat.** The boiler is released 30 minutes into shortage and
takes about another hour to bring the house loop to 60 °C, so an hour counted from the lock
opening would pass on a cold buffer. The hour runs from the guard passing instead, inside a
slot or not, which keeps the one-hour bound without guessing how long the boiler takes.

**Buffer temperature guards a window.** A window on a cold buffer would strip heat back out of
the cylinders, so it needs **buffer top ≥ 60 °C, or boiler flow ≥ 60 °C while the Fröling is
heating**. Buffer top measures stored heat but lags ignition by 10–15 minutes. The boiler flow
joins the heat loop directly, so while the boiler's pump runs the house can take all of its
heat. Boiler flow (Fröling register `30001`, `temperature/103`) is the boiler's own
temperature, which stays high for hours after a burn with the pump stopped, while the loop
draws on the buffer. It counts only in status 3, Heating (register `34002`). The shutdown and
ready states leave the guard to buffer top and give up a few minutes of pump run-on. The guard
is checked throughout the hour and, once passed, holds the enable closed to the end of the
window, so a burn ending mid-window does not cycle the zone valves. A window running into the
next one carries over.

**The time clock wins.** `Switch.Set` overrides `follow` until the next input edge, so the
controller never opens the enable while the clock is calling: a window ending at 06:00 must
not cancel a request made at 05:30.

**DHW demand releases the biomass; a window does not.** A window exists because the heat is
already there.

**While the back-up heater is on, every hour is a window.** The towel rails are on the DHW
circuit, so they are extra emitters while a cylinder reheats from the buffer, and more heat
into the house lets the biomass come off sooner. The rails flow only while a cylinder stat
calls, so this is opportunistic. Each hour is guarded afresh rather than carried over, since
the back-up heater can stay on for days. Shortage slots and the entry window outrank it.
A broker drop does not withdraw an hour already held, like any other window.

**No DHW from the buffer otherwise.** The immersions make the same water from the same
surplus more directly.

Nothing arbitrates between DHW and space heating, since the Grant does not know DHW exists.
On a marginal buffer DHW wins.

---

## When the Fröling bridge falls over

When `dbus-froeling` loses its Modbus link it keeps publishing the last value and sets
`/Connected` to 0. Controllers that rely on a Fröling reading also read `/Connected`, and
keep asking for it with the keepalive, since it changes rarely. One path covers all four
services, which share a Modbus client.

**No message is a reading.** A value the bridge never read arrives as `{"value": null}`; when
the bridge service itself vanishes, the Cerbo sends a zero-byte message on each of its paths
([dbus-flashmq](https://github.com/victronenergy/dbus-flashmq), "Disappearing D-Bus
service"). Every controller treats both alike: the reading is cleared, not held, and a
`/Connected` that is empty or null is the bridge down. A held value would otherwise go on
guarding a window or driving the thermal dump with nothing behind it. A boiler state cleared
this way makes the next reading a first one, so .164 counts no ignition across the gap.

| Controller | With the bridge down |
|---|---|
| `thermal-dump-controller.js` (.156) | Suppresses the fan coil and pump, since a stale "boiler stopped" could run them during a burn |
| `heating-relay-controller.js` (.164) | Sees no ignitions, so the exercise slot is not skipped. No other rung reads the Fröling |
| `dhw-controller.js` (.123) | Runs its shortage windows without the temperature guard, and no back-up heater windows |
| `soc-relay-controller.js` (.209) | Treats the Fröling as not faulted ([why](#a-faulted-fröling-keeps-the-heat-pump-running)) |

**DHW assumes the boiler works, in shortage.** .164 has released the boiler, and the buffer is
the only route to hot water, so a stale reading must not block it. Being wrong costs the heat
loop pump and a cool cylinder staying cool. A back-up heater window does not run blind: the
immersions can still make the water.

---

## Exercise run

The Fröling needs to move periodically even when no heat is needed, to keep augers, grates
and ignition free of tar and moisture, and it may sit idle through damp weather now the heat
pump carries the heating.

Every other Sunday at 11:00 the boiler is released for 90 minutes (the minimum on time),
unless it has been seen to light in the previous 14 days. Ignitions are remembered in RAM, so
a reboot costs at most one unneeded exercise. In summer, with the buffer held at 75 °C by the
immersions, a slot may pass without a burn.

---

## Deliberately absent

**No alerting.** The Fröling has its own remote monitoring.

**DHW Enable cannot tell whether a charge happened.** .123 has no metering. A 1PM in its place
would see the stat, valve and pump load: useful for diagnostics, not needed for control.

**The immersions do not watch the boiler.** In shortage the heat pump and immersions are both
off, so SOC climbs on hydro whether or not the boiler lit, and the immersions return at 90%.
A jammed hopper becomes a slow return to electric heating over about a day.

**The EVCS is not shed on shortage.** Manual mode means charge regardless. Auto mode stops on
its own surplus criteria.

**No threshold is exposed on any device.** Every relay's numbers live in one table in the
file. A slider drifts: component `202` is shared with the old `smart-load-controller.js`,
stops at 50, and had already disagreed with the documents about .90 and .91.

---

## Relay configuration

Each relay's behaviour with no script running should be sensible: for a relay inserted into
existing controls, what the system did before the Shelly; for a dump load, off.

| Relay | Configuration | Unscripted behaviour |
|---|---|---|
| Heat Pump Enable (.209) | `detached`, `initial_state: "on"`, no `auto_on`/`auto_off` | Heat pump runs. Nothing is wired to its input, so `match_input` would lock it out on every power cycle |
| Boiler Release (.164) | `detached`, `initial_state: "off"` | Not released: without the script the back-up heater does not reach the boiler. The relay is normally-open and cannot be a changeover |
| DHW Enable (.123) | `follow`, `match_input` | The time clock passes straight through |
| Buffer immersions (.65, .161) | `detached`, `initial_state: "off"` | Nothing dumps; an input edge cannot override the controller |
| DHW immersions (.88 .91 .100) | `detached`, `initial_state: "off"` | Nothing heats until a controller says so |
| DHW immersion lead relay (.90) | `follow`, `match_input` | The manual time switch still makes hot water |

A `Switch.Set` overrides `follow` until the next input edge, so a script can hold .123
or the lead relay closed for its own reasons without giving up the hardware path.

`match_input` needs `follow`: on .164 (firmware 2.2.0) `Switch.SetConfig` rejects it with
`detached` as an invalid combination. So .164, which
must be `detached` to hold a release
([ADR 0006](docs/adr/0006-boiler-release-is-driven-by-its-script.md)), boots with its relay
open until the script starts.
