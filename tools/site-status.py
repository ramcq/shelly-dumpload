#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
# Copyright (c) 2025-2026 Robert McQueen
"""Live snapshot of the site: battery, flows, VE.Bus, generator, every acload, temperatures,
and each controller's status line. Read-only. Needs mosquitto-clients and the site VPN.

Usage: tools/site-status.py [--seconds N] [--raw]
POWER.md is the device inventory; acload names come from the Cerbo's CustomName.
"""

import argparse
import json
import socket
import subprocess
import sys
import time
import urllib.request

CERBO = "192.168.1.71"
PORTAL = "c0847dc9a794"

# (label, topic under N/<portal>/)
SYSTEM = [
    ("Battery SOC %", "system/0/Dc/Battery/Soc"),
    ("Battery W (+ charging)", "system/0/Dc/Battery/Power"),
    ("AC consumption W", "system/0/Ac/Consumption/L1/Power"),
    ("AC-coupled generation W", "system/0/Ac/PvOnOutput/L1/Power"),
    ("Genset W", "system/0/Ac/Genset/L1/Power"),
    ("Active input source (code)", "system/0/Ac/ActiveIn/Source"),
    ("VE.Bus state (9 = Inverting)", "vebus/276/State"),
    ("Inverter output W", "vebus/276/Ac/Out/L1/P"),
    ("Generator state (code)", "generator/0/State"),
    ("Generator run reason code", "generator/0/RunningByConditionCode"),
    ("Generator runtime s", "generator/0/Runtime"),
    ("Hydro (pvinverter/33) W", "pvinverter/33/Ac/Power"),
    ("Tracker solar (pvinverter/31) W", "pvinverter/31/Ac/Power"),
    ("Ground solar (pvinverter/21) W", "pvinverter/21/Ac/Power"),
    ("DC hydro (dcsource/279) W", "dcsource/279/Dc/0/Power"),
    ("Heat pump W", "heatpump/60/Ac/Power"),
    ("EVCS W", "evcharger/40/Ac/Power"),
    ("Buffer top C", "temperature/100/Temperature"),
    ("Buffer bottom C", "temperature/101/Temperature"),
    ("Boiler flow C", "temperature/103/Temperature"),
    ("Fröling furnace status code", "digitalinput/102/FurnaceStatusCode"),
    ("Fröling bridge connected", "digitalinput/102/Connected"),
]
ACLOAD = ["acload/+/Ac/Power", "acload/+/CustomName"]

# (ip, label, status Text id): the controllers' status lines
CONTROLLERS = [
    ("192.168.1.209", "Heat Pump Enable", 204),
    ("192.168.1.164", "Boiler Release", 200),
    ("192.168.1.123", "DHW Enable", 200),
    ("192.168.1.90", "DHW Left Bottom", 204),
    ("192.168.1.88", "DHW Left Top", 204),
    ("192.168.1.91", "DHW Right", 204),
    ("192.168.1.100", "DHW Annex", 204),
    ("192.168.1.156", "Thermal dump", 200),
    ("192.168.1.251", "Surplus dump", 200),
]


def cerbo_reachable() -> bool:
    try:
        socket.create_connection((CERBO, 1883), timeout=3).close()
        return True
    except OSError:
        return False


def mqtt_snapshot(seconds: int) -> dict:
    """Subscribe, then ask for a republish; return {relative topic: value}."""
    prefix = f"N/{PORTAL}/"
    cmd = ["mosquitto_sub", "-h", CERBO, "-v", "-W", str(seconds)]
    for _, topic in SYSTEM:
        cmd += ["-t", prefix + topic]
    for topic in ACLOAD:
        cmd += ["-t", prefix + topic]
    sub = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True)
    time.sleep(1)  # the subscription must exist before the republish it asks for
    subprocess.run(["mosquitto_pub", "-h", CERBO, "-t", f"R/{PORTAL}/keepalive", "-m", ""],
                   timeout=5, check=False)
    out, _ = sub.communicate(timeout=seconds + 5)
    values = {}
    for line in out.splitlines():
        topic, _, payload = line.partition(" ")
        try:
            values[topic[len(prefix):]] = json.loads(payload).get("value")
        except (ValueError, AttributeError):
            pass
    return values


def status_line(ip: str, text_id: int) -> str:
    try:
        with urllib.request.urlopen(f"http://{ip}/rpc/Text.GetStatus?id={text_id}",
                                    timeout=4) as r:
            return json.load(r).get("value", "")
    except Exception as e:  # noqa: BLE001 - report and carry on to the next device
        return f"(no answer: {e.__class__.__name__})"


def fmt(v):
    return f"{v:.1f}" if isinstance(v, float) else str(v)


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--seconds", type=int, default=6, help="MQTT listen time (default 6)")
    ap.add_argument("--raw", action="store_true", help="print every topic received")
    args = ap.parse_args()

    if not cerbo_reachable():
        print(f"Cerbo {CERBO}:1883 does not answer. The site LAN is reached over the VPN: "
              "is it up?", file=sys.stderr)
        sys.exit(2)

    v = mqtt_snapshot(args.seconds)
    if args.raw:
        for k in sorted(v):
            print(k, fmt(v[k]))
        return

    print(f"== System ({time.strftime('%H:%M:%S')})")
    for label, topic in SYSTEM:
        print(f"  {label:34} {fmt(v.get(topic, '-'))}")

    print("== AC loads")
    ids = sorted({k.split("/")[1] for k in v if k.startswith("acload/")}, key=int)
    for i in ids:
        name = v.get(f"acload/{i}/CustomName") or "?"
        print(f"  acload/{i:3} {name:38} {fmt(v.get(f'acload/{i}/Ac/Power', '-'))} W")

    print("== Controllers")
    for ip, label, text_id in CONTROLLERS:
        print(f"  {label:17} {ip:15} {status_line(ip, text_id)}")


if __name__ == "__main__":
    main()
