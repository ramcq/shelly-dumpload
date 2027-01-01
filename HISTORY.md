# Muttonhall Logged History

Where past readings are kept and how to query them. Live readings come from the Cerbo
(`tools/site-status.py`).

## Which source

| Source | Holds | Step | Reaches back |
|---|---|---|---|
| Local emoncms, `http://192.168.1.72` | Electrical, heat, tank and control readings, 60 feeds | 60 s | Dates under [Local feeds](#local-feeds); kept indefinitely |
| emoncms.org | Heat plant, rooms and heat-side meters; nothing from the Cerbo | 10 s or 60 s | Dates under [emoncms.org feeds](#emoncmsorg-feeds) |
| VRM, `tools/vrm-history.py` | Everything the Cerbo publishes | 1-15 minutes, irregular | About six months for device detail |

- **Electrical history, or electrical against heat:** local emoncms. Its steps are even, so
  series line up, and a short event that falls between two VRM readings still shows.
- **The Grant, the Fröling or the rooms in detail:** emoncms.org. VRM has no Grant readings, room
  temperatures, heat meter or Fröling furnace status.
- **Inverter state and output, overload, alarms, input power, circulation pump:** VRM only.
- **A check on either:** compare the two, from *Own from* onwards. Before that the local feeds are
  VRM's own readings.

VRM's limit is Victron's: its
[FAQ](https://www.victronenergy.com/live/vrm_portal:faq) promises six months of detail, longer
for state of charge, and five years of kWh totals.

## How readings arrive

emonHub on the emonHP (`pi@192.168.1.72`) reads each source and posts to one or both emoncms.

| emonHub section | Source | Local | emoncms.org |
|---|---|---|---|
| `Victron` | Cerbo MQTT, 10 s | Yes | No |
| `ShellyLocal` | Inputs of .156, .123 and .164 | Yes | No |
| `Shelly` | Heat pump meter and buffer immersions, direct from the Shellys | Yes | Yes |
| `MBUS` | Heat meter, 30 s | Yes | Yes |
| `Froeling` | Lambdatronic Modbus | Yes | Yes |
| `Grant` | ecoNET box on the LAN | Yes | Yes |
| `Evohome` | Radiator zones by radio, 60 s | Yes | Yes |

An input with no feed keeps only its latest value, in `/input/list.json`. Among these on the
local emoncms are each DHW immersion's relay state, and `input0_state` on the nodes `dhw_clock`
(DHW demand), `backup_heater` and `garage_fan` (frost thermostat).

The feed list with its reasons, and the emonHub configuration, are in `deploy/` in
`~/claude/muttonhall-dashboard`, the guest screen that reads the local feeds.

## Local feeds

All are PHPFina at 60 s. *From* is the earliest reading. *Own from* is where emonHub's recording
begins; anything earlier was imported from VRM's exports.

| Id | Feed | Unit | VRM code | From | Own from |
|---|---|---|---|---|---|
| 21 | `battery_soc` | % | `SOC:512` | 2025-06-01 | 2026-12-28 |
| 22 | `battery_power`, positive charging | W | `bp:0` | 2025-08-23 | 2026-12-28 |
| 24 | `consumption_power` | W | `a1:0` | 2025-08-23 | 2026-12-28 |
| 25, 26 | `hydro_power`, `_energy` | W, kWh | `pP1:33` | 2025-08-23 | 2026-12-28 |
| 27, 28 | `solar_tracker_power`, `_energy` | W, kWh | `pP1:31` | 2025-08-23 | 2026-12-28 |
| 29, 30 | `solar_ground_power`, `_energy` | W, kWh | `pP1:21` | 2025-08-23 | 2026-12-28 |
| 34 | `car_charger_power`, the EVCS | W | `evp:40` | 2025-08-23 | 2026-12-28 |
| 48 | `generator_power`, either AC input | W | `gs1:0` | 2025-12-01 | 2026-12-29 |
| 49 | `backup_hydro_power` | W | | 2026-12-29 | 2026-12-29 |
| 62 | `generator_input`: 0 AC In 1, 1 AC In 2, 240 neither | | `AI:276` | 2025-06-01 | 2026-12-31 |
| 63 | `generator_reason`, diesel only | | `gaRC:0` | 2026-12-31 | 2026-12-31 |
| 51, 52 | `battery_voltage`, `battery_temp` | V, °C | | 2025-08-23 | 2026-12-31 |
| 53, 54 | `battery_cell_max_voltage`, `_min_voltage` | V | | 2025-08-23 | 2026-12-31 |
| 55 | `battery_charge_limit` | A | | 2025-08-23 | 2026-12-31 |
| 56, 57 | `water_tank_level`, `diesel_tank_level` | % | | 2025-08-23 | 2026-12-31 |
| 1, 2 | `heat_pump_power`, `_energy` | W, Wh | `hp1p:60` | 2026-08-31 | 2026-12-28 |
| 3, 4 | `buffer_immersion_1_power`, `_energy` | W, Wh | `a1p:58` | 2025-11-09 | 2026-12-28 |
| 5, 6 | `buffer_immersion_2_power`, `_energy` | W, Wh | `a1p:57` | 2025-11-09 | 2026-12-28 |
| 7, 8 | `buffer_immersion_3_power`, `_energy` | W, Wh | `a1p:53` | 2025-11-09 | 2026-12-28 |
| 9, 10 | `buffer_immersion_4_power`, `_energy` | W, Wh | `a1p:59` | 2026-08-30 | 2026-12-28 |
| 37, 38 | `hot_water_left_bottom_power`, `_energy` | W, kWh | `a1p:50` | 2025-11-09 | 2026-12-29 |
| 40, 41 | `hot_water_left_top_power`, `_energy` | W, kWh | `a1p:52` | 2025-11-09 | 2026-12-29 |
| 43, 44 | `hot_water_right_power`, `_energy` | W, kWh | `a1p:54` | 2025-11-09 | 2026-12-29 |
| 46, 47 | `hot_water_annex_power`, `_energy` | W, kWh | `a1p:51` | 2025-11-09 | 2026-12-29 |
| 58 | `boiler_release`, relay of .164 | 0/1 | | 2026-08-31 | 2026-12-31 |
| 59 | `heat_pump_enable`, relay of .209; 0 is the lock open | 0/1 | | 2026-08-31 | 2026-12-31 |
| 60 | `dhw_enable`, relay of .123 | 0/1 | | 2026-08-31 | 2026-12-31 |
| 61 | `garage_fan`, relay of .156 | 0/1 | | 2026-02-26 | 2026-12-31 |
| 13, 14 | `buffer_top`, `buffer_bottom` | °C | `tsT:100`, `tsT:101` | 2025-11-03 | 2026-12-28 |
| 64 | `boiler_temp` | °C | `tsT:103` | 2026-08-31 | 2026-12-31 |
| 15 | `furnace_status` | code | | 2026-12-28 | 2026-12-28 |
| 50 | `heat_pump_output`, the Grant's own figure | kW | | 2026-12-29 | 2026-12-29 |
| 65, 66 | `heat_pump_flow_temp`, `_return_temp` | °C | | 2026-12-31 | 2026-12-31 |
| 11, 12 | `house_heat_power`, `_energy`, the heat meter | W, kWh | | 2026-12-28 | 2026-12-28 |
| 67, 68 | `house_heat_flow_temp`, `_return_temp` | °C | | 2026-12-31 | 2026-12-31 |
| 69 | `house_heat_flow_rate` | m³/h | | 2026-12-31 | 2026-12-31 |
| 16 | `outside_temp`, the Grant's sensor | °C | | 2026-12-28 | 2026-12-28 |
| 17, 18 | `atrium_temp`, `annex_temp` | °C | | 2026-12-28 | 2026-12-28 |
| 19, 20 | `sitting_room_temp`, `kitchen_temp` | °C | | 2026-12-28 | 2026-12-28 |

## emoncms.org feeds

| Tag | Ids | Feeds | Step | From |
|---|---|---|---|---|
| `heatpump` | 532840-532844 | `heatpump_heat` (W), `_heat_kwh`, `_flowT`, `_returnT`, `_flowrate` (l/min) | 10 s | 2025-11-03 |
| `heatpump_elec` | 547216, 547217 | `a_power`, `a_energy` (Wh) | 10 s | 2026-10-12 |
| `buffer_imm_1_2` | 547212, 547214; 547213, 547215 | Immersion 1 power, energy; immersion 2 power, energy | 10 s | 2026-10-11 |
| `buffer_imm_3` | 547208, 547209 | Power, energy (Wh) | 10 s | 2026-10-11 |
| `buffer_imm_4` | 547210, 547211 | Power, energy (Wh) | 10 s | 2026-10-11 |
| `froeling` | 549368-549373 | `furnace_status`, `boiler_output` (%), `boiler_temp`, `return_temp`, `buffer_top`, `buffer_bottom` | 60 s | 2026-11-11 |
| `froeling` | 552398-552400 | `flue_temp`, `residual_o2`, `lambda_status` | 60 s | 2027-01-01 |
| `Grant` | 549374, 549375, 549383 | `flow_temp`, `return_temp`, `target_flow_temp` | 60 s | 2026-11-11 |
| `Grant` | 549377, 549379, 549380, 549381 | `output_power` (kW, though labelled W), `weather_sensor_temp`, `buffer_temp_top`, `_bottom` | 60 s | 2026-11-11 |
| `Grant` | 549384, 549388, 549389 | Circuit 1 (annex): `touchscreen_ambient_temp`, pump, thermostat | 60 s | 2026-11-11 |
| `Grant` | 549367, 549390-549393 | Circuit 2 (radiators): target flow, measured flow, mixer valve, pump, thermostat | 60 s | 2026-11-11 |
| `Grant` | 549394, 549397, 549399, 549400 | Circuit 3 (atrium): room, measured flow, pump, thermostat | 60 s | 2026-11-11 |
| `Grant` | 550718-550721 | `backup_heater`, `compressor_frequency`, `no_heat_demanded`, `system_pressure` | 60 s | 2026-11-22 |
| `Grant` | 552045 | `flow_rate` | 60 s | 2026-12-20 |
| `evohome` | 552008-552015 | Room temperatures | 60 s | 2026-12-20 |
| `evohome` | 552016-552022 | Radiator valve demand (%) | 60 s | 2026-12-20 |
| `metoffice` | 528729 | `outside_temperature`, a forecast, so it runs past the present | 1 h | 2025-08-12 |

`/feed/list.json` is the record of what exists; these tables are for choosing.

## Reading the figures

- **Imported history is coarser than its step.** VRM's readings are held for up to 17 minutes, so
  a flat run may be one reading, and short peaks are missing. Longer gaps are empty.
- **6 May to 30 June 2026 is missing** from the imported feeds already running then, except
  `battery_soc` and `generator_input`. Most of those dated August 2025 hold one day then,
  and resume on 3 November. `water_tank_level` resumes on 23 January 2026.
- **`generator_power` and `backup_hydro_power` are empty while the source is off.** Read a gap as
  zero.
- **Energy feeds are running counters.** Take the last reading less the first. The heat pump and
  buffer immersions count in Wh, everything else in kWh.
- **The `heatpump` and `house_heat` feeds are the heat meter:** all heat sent to the house,
  the Fröling's included, not the heat pump's output.
- **`heat_pump_output` and `output_power` overstate the heat:** see
  [HEATING.md](HEATING.md#heat-pump-limits).
- **`furnace_status` is a Fröling code.** `FURNACE_STATUS_MAP` in
  `~/dbus-froeling/dbus-froeling.py` names them.

## Querying

Both emoncms answer the same API. Each has its own keys: `EMONCMS_READ_KEY` in
`~/.config/mcp-env/emoncms.env` is for emoncms.org, and the local one refuses it. The local
read-only key is on its account page. Use a read key; queries never need the write key.

```sh
. ~/.config/mcp-env/emoncms.env
end=$(date +%s); start=$((end - 21600))
curl -s -H "Authorization: Bearer $EMONCMS_READ_KEY" \
  "https://emoncms.org/feed/data.json?ids=549372,549368&start=$start&end=$end&interval=600"
```

- `start` and `end` are epoch seconds or milliseconds. Times come back in milliseconds, UTC;
  `timeformat=iso8601` returns text. `tools/vrm-history.py` prints local time.
- `interval` is in seconds. Without `average=1` each point is the single reading at that time, and
  null if there is none. The heat meter reads every 30 s into a 10 s feed, so two points in three
  are null: a null is not an outage. Ask for the average of a power or temperature, and never of
  a status code.
- `id=` returns one series, `ids=` a list of them. `/feed/getmeta.json?id=` gives the first
  reading's time and the step.

Without a local key, the feed files can be read over SSH. They are little-endian: `.meta` holds the
step and first reading's time as 32-bit integers at bytes 8 and 12, `.dat` one 32-bit float per
step, NaN for no reading. The files are written every five minutes, so they trail the API.

```sh
ssh pi@192.168.1.72 python3 - 21 "$(date -d '2 hours ago' +%s)" <<'PY'
import struct, sys, time
feed, start = int(sys.argv[1]), int(sys.argv[2])
path = f"/var/opt/emoncms/phpfina/{feed}"
step, first = struct.unpack("<2I", open(path + ".meta", "rb").read()[8:16])
with open(path + ".dat", "rb") as f:
    f.seek(max(0, (start - first) // step) * 4)
    data = f.read()
t = first + max(0, (start - first) // step) * step
for (v,) in struct.iter_unpack("<f", data[:len(data) // 4 * 4]):
    print(time.strftime("%F %H:%M", time.localtime(t)), v)
    t += step
PY
```

Read only: emoncms appends to these files while it runs.
