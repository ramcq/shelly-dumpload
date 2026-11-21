# Inverter overload opens the heat pump lock

Heat Pump Enable (.209) opens its relay when inverter output exceeds 13 kW, on the MQTT
message, ahead of the shortage latch and the faulted-Fröling rule. It closes the relay only
when output plus the heat pump's highest draw, 7.5 kW, is under 13 kW. This is the DHW
immersions' overload rung and headroom check, with the heat pump's figure.

## Why

The Quattros switch off about a minute after an overload warning, and a faulted Quattro does
not take the generator's input ([POWER.md](../../POWER.md#inverter-capacity)). The heat
pump is the largest load the scripts control, and it was shed only once VE.Bus left
Inverting, which a faulted Quattro does too late.

## Rejected

- **Leave it to the generator's overload start.** It waits 30 s, then has to start, and a
  faulted Quattro does not take its input.
- **Headroom only after an overload.** Closing on a generator stop, a VE.Bus reset or SOC
  reaching 90% would put the heat pump straight onto a loaded inverter.
- **Overload as a term of the latch.** An overload lasts as long as the house load does; a
  latch would hold the heat pump off until 90%.
- **A faulted Fröling keeping the heat pump running through overload.** A tripped inverter
  takes the Fröling's supply with it.

## Consequences

- The heat pump does not start while inverter output is over 5.5 kW. 7.5 kW is its highest
  measured draw, so this errs on holding off.
- A brief overload stops the compressor, as it sheds an immersion.
- Each opening is shortage to the followers: the DHW immersions shed, .123 starts an entry
  window, and a hold past 30 minutes releases the biomass.
- Household loads no script controls can still overload the inverter on their own.
