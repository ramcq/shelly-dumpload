#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
# Copyright (c) 2025-2026 Robert McQueen
"""Logged history from VRM, merged into one timeline. Read-only.

  tools/vrm-history.py SOC:512 OP1:276 a1p:60 --start=-6h
  tools/vrm-history.py OP1:276 --start "2026-11-21 17:00" --end "2026-11-21 19:00" --csv
  tools/vrm-history.py --find overload     # search attribute codes by description

Codes this site answers to (code:instance):
  SOC:512 state of charge          bp:0 battery power        a1:0 AC consumption L1
  OP1:276 inverter output power    IP1:276 input power       S:276 VE.Bus state
  eO:276 overload                  AI:276 active input       gs1:0 genset L1
  gaS:0 generator state            gaRC:0 generator run reason
  pP1:21|31|33 PV inverter power (ground solar, tracker, hydro)
  a1p:50-59 AC meter power (the acload table in POWER.md)    hp1p:60 heat pump power
  dis:102 digital input state      tsT:100|101 buffer top, bottom temperature
  evp:40 EVCS power                iO:40 EVCS overload alarm

The token is VRM_TOKEN in ~/.config/mcp-env/vrm.env. Resolution is VRM's, and varies
(5-15 minute steps are usual): the header line says what came back.
"""

import argparse
import csv
import datetime as dt
import json
import os
import sys
import urllib.parse
import urllib.request

SITE = 358416
API = "https://vrmapi.victronenergy.com/v2"
TOKEN_FILE = os.path.expanduser("~/.config/mcp-env/vrm.env")


def token() -> str:
    try:
        with open(TOKEN_FILE) as f:
            for line in f:
                if line.startswith("VRM_TOKEN="):
                    return line.split("=", 1)[1].strip().strip('"')
    except OSError:
        pass
    sys.exit(f"No VRM_TOKEN in {TOKEN_FILE}")


def get(path: str, params: list) -> dict:
    url = f"{API}{path}?{urllib.parse.urlencode(params)}"
    req = urllib.request.Request(url, headers={"X-Authorization": f"Token {token()}"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def when(text: str, now: dt.datetime) -> int:
    """Epoch seconds from "-6h" or "-90m" (pass as --start=-6h), "HH:MM" (today, local),
    "YYYY-MM-DD HH:MM", or epoch seconds."""
    if text.startswith("-") and text[-1] in "hm" and text[1:-1].isdigit():
        n = int(text[1:-1])
        return int((now - dt.timedelta(hours=n) if text[-1] == "h"
                    else now - dt.timedelta(minutes=n)).timestamp())
    for fmt in ("%H:%M", "%Y-%m-%d %H:%M"):
        try:
            t = dt.datetime.strptime(text, fmt)
            if fmt == "%H:%M":
                t = now.replace(hour=t.hour, minute=t.minute, second=0, microsecond=0)
            return int(t.timestamp())
        except ValueError:
            pass
    if text.isdigit():
        return int(text)
    sys.exit(f"Cannot read time {text!r}")


def find(pattern: str):
    attrs = get("/data-attributes", [])
    attrs = attrs.get("data", attrs)
    rows = attrs.values() if isinstance(attrs, dict) else attrs
    pat = pattern.lower()
    for a in sorted(rows, key=lambda a: str(a.get("code"))):
        text = f"{a.get('code')} {a.get('description', '')}"
        if pat in text.lower():
            print(f"{a.get('code'):10} {a.get('description', '')}")


def series(code: str, instance: str, start: int, end: int, window: int) -> dict:
    """{epoch: value}, fetched in windows so a long span keeps VRM's finer resolution."""
    points = {}
    s = start
    while s < end:
        e = min(s + window, end)
        data = get(f"/installations/{SITE}/widgets/Graph",
                   [("attributeCodes[]", code), ("instance", instance),
                    ("start", s), ("end", e)])["records"]["data"]
        if isinstance(data, dict):
            for pts in data.values():
                for p in pts:
                    points[int(p[0])] = p[1]
        s = e
    return points


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0],
                                 epilog=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    ap.add_argument("specs", nargs="*", metavar="CODE:INSTANCE")
    ap.add_argument("--start", default="-6h")
    ap.add_argument("--end", default="-0m")
    ap.add_argument("--window", type=int, default=3600, help="seconds per request (3600)")
    ap.add_argument("--csv", action="store_true")
    ap.add_argument("--find", metavar="TEXT", help="search attribute codes and exit")
    args = ap.parse_args()

    if args.find:
        find(args.find)
        return
    if not args.specs:
        ap.error("give at least one CODE:INSTANCE, or --find TEXT")

    now = dt.datetime.now()
    start, end = when(args.start, now), when(args.end, now)
    cols = {}
    for spec in args.specs:
        code, _, instance = spec.partition(":")
        cols[spec] = series(code, instance or "0", start, end, args.window)

    times = sorted({t for s in cols.values() for t in s})
    steps = sorted(b - a for a, b in zip(times, times[1:]))
    median = steps[len(steps) // 2] if steps else None
    print(f"# {len(times)} times, median step {median} s; "
          + ", ".join(f"{k}: {len(v)}" for k, v in cols.items()), file=sys.stderr)

    out = csv.writer(sys.stdout) if args.csv else None
    header = ["time"] + list(cols)
    if out:
        out.writerow(header)
    else:
        print("  ".join(h.rjust(9) for h in header))
    for t in times:
        stamp = dt.datetime.fromtimestamp(t).strftime("%m-%d %H:%M:%S" if out else "%H:%M:%S")
        row = [cols[k].get(t, "") for k in cols]
        if out:
            out.writerow([stamp] + row)
        else:
            print("  ".join([stamp.rjust(9)] + [
                (f"{v:.1f}" if isinstance(v, float) else str(v)).rjust(9) for v in row]))


if __name__ == "__main__":
    main()
