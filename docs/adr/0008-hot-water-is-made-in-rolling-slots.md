# Hot water is made in rolling immersion slots

Each cylinder's DHW immersion runs for two hours in every six, in turn, whatever the SOC band
says. The rules are in [CONTROLS.md](../../CONTROLS.md#immersion-slots).

## Why

On the SOC bands alone, water is heated only at 94% SOC and above. On 25 December 2026 SOC fell
from 93% to 83% between 11:00 and 14:00, no DHW immersion drew power from about 12:00 to 15:00
(VRM, `acload/50`, `/51`, `/52` and `/54`), and the house ran out of hot water.

The manual time switch was meant to cover this. It counts mains cycles, and off grid the
frequency varies, so its periods drift: that day three immersions drew at once from about 15:19
with SOC at 87-92%, below every band, which fits a midday period running three hours late.

Two hours at 2.7 kW, four times a day, is about 21 kWh per cylinder. The most any cylinder took
on 24 and 25 December was 16 kWh.

## Rejected

- **Longer slots around midday for solar.** Solar raises SOC, and the bands act on that when it
  happens. In the week to 25 December solar averaged about 1 kW at its peak against 7.9 kW of
  hydro.
- **Every cylinder at once.** About 8 kW, often when the battery is lowest.
- **A SOC floor for slots.** Shortage already sheds them at 40%. A second threshold would be one
  more number to keep in step with it.
- **Lower SOC bands.** All the cylinders would then draw together, and still stop at a threshold.
- **One relay running the sequence.** Every cylinder would depend on it. Fixed hours need nothing
  between the devices.

## Consequences

- With little hydro, slots draw the battery down and shortage comes sooner.
- A cylinder emptied just after its slot waits up to four hours for the next, unless SOC is in its
  band. The time switch covers that.
- Slots depend on the device having synchronised its clock, and on .209 being heard.
