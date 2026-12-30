// SPDX-License-Identifier: MIT
// Copyright (c) 2025-2026 Robert McQueen
//
// Loads a controller script under stubbed Shelly globals and appends an exports line.
// Shelly.call calls back only when a test answers it, so init() stalls after resolving
// device identity. deliver(), runTimers() and answer() drive the path a device takes:
// broker message, poll, RPC reply. A test of behaviour uses them, not internals.

const fs = require("fs");
const os = require("os");
const path = require("path");

const REPO_ROOT = path.join(__dirname, "..");

// What tests can reach. A name a script lacks exports undefined.
const EXPORTED = [
  "config",
  "state",
  // surplus-dump-controller
  "calculateDesiredState",
  "calculateAvailablePower",
  "calculateMaxDumpPower",
  "suppressAllLoads",
  "isLoadLocked",
  "shouldChangeDimmer",
  "isEvcsAutoWithCar",
  "getEvcsHeadroom",
  "applyDesiredState",
  "sendRemoteSwitchCommand",
  "getDumpLoadPower",
  // thermal-dump-controller
  "isLoadStalled",
  "setupEventHandlers",
  "getOutput",
  "turnOutputOn",
  "turnOutputOff",
  "updateOutputStates",
  "isDumpLoadStalled",
  "getDumpLoadState",
  // soc-relay-controller
  "applySettingsForDevice",
  "inShortage",
  "updateShortageLatch",
  "shortageReason",
  "setupVirtualComponents",
  "handleMqttConnected",
  "connectMqtt",
  "recordSwitchTime",
  "assignFollowedTopics",
  "requestFollowedStatus",
  "determineDeviceIdentity",
  "finishSetup",
  "inImmersionSlot",
  // heating-relay-controller
  "refreshUptime",
  "releaseReason",
  "shortageDue",
  "exerciseDue",
  "outstandingReadings",
  // dhw-controller
  "localHourText",
  "guardTemperature",
  "guardSatisfied",
  "bridgeIsDown",
  "bufferUnreadable",
  "currentWindowKey",
  "updateWindow",
  "updateWindowGuard",
  "windowOpen",
  "enableReason",
  // common
  "setupMqttSubscriptionsAndKeepalive",
  "processMqttMessage",
  "updateStatus",
  "checkSystemState",
  "resetMqttData",
];

function exportsLine() {
  const entries = EXPORTED.map(
    (name) => name + ": typeof " + name + " !== \"undefined\" ? " + name + " : undefined"
  );
  return "\nmodule.exports = { " + entries.join(", ") + " };\n";
}

let loadCounter = 0;

// Device uptime clock, owned by the most recent load. Starts at one minute.
const INITIAL_UPTIME_MS = 60 * 1000;
let clockUptimeMs = INITIAL_UPTIME_MS;

// Advance uptime by ms; returns the new uptime.
function advanceClock(ms) {
  clockUptimeMs += ms;
  return clockUptimeMs;
}

// Current uptime in ms.
function uptimeMs() {
  return clockUptimeMs;
}

// `sys` status: uptime only. No unixtime/last_sync_ts, so the wall clock reads unsynced.
function sysStatus() {
  return { uptime: clockUptimeMs / 1000 };
}

// Load a fresh copy of `scriptName` as if on `deviceId` (default: no role).
// Returns its exports, recorded MQTT, RPC calls, timers and handlers, and `statuses`:
// component statuses a test sets for Shelly.getComponentStatus to return.
function load(scriptName, deviceId) {
  const published = [];
  const subscribed = [];
  const subscriptions = [];
  const calls = [];
  const timers = [];
  const handlers = {};
  const statuses = {};

  // Fresh clock per load.
  clockUptimeMs = INITIAL_UPTIME_MS;

  // `sys` from the clock; anything else only once a test sets it.
  function deviceStatus(key) {
    return key === "sys" ? sysStatus() : (statuses[key] || null);
  }

  const source =
    fs.readFileSync(path.join(REPO_ROOT, scriptName), "utf8") + exportsLine();

  const stubs = {
    Shelly: {
      // Recorded; called back by answer().
      call: function (method, params, cb) { calls.push({ method, params, cb }); },
      // Recorded so a test can deliver device events.
      addStatusHandler: function (fn) { handlers.status = fn; },
      addEventHandler: function (fn) { handlers.event = fn; },
      getComponentStatus: function (key) { return deviceStatus(key); },
      getComponentConfig: function () { return null; },
      getDeviceInfo: function () {
        return { id: deviceId || "shelly1pmg3-000000000000" };
      },
    },
    MQTT: {
      subscribe: function (topic, cb) {
        subscribed.push(topic);
        subscriptions.push({ topic: topic, cb: cb });
      },
      publish: function (topic, payload) { published.push({ topic, payload }); },
      setConnectHandler: function (fn) { handlers.connect = fn; },
      setDisconnectHandler: function (fn) { handlers.disconnect = fn; },
    },
    Timer: {
      // Recorded, not run.
      set: function (ms, repeat, fn) {
        timers.push({ ms: ms, repeat: repeat, fn: fn });
        return timers.length;
      },
      clear: function () {},
    },
    Virtual: {
      getHandle: function () { return null; },
    },
  };

  // Distinct temp filename bypasses the require cache: fresh state per load.
  const tmp = path.join(
    os.tmpdir(),
    "shelly-under-test-" + process.pid + "-" + loadCounter++ + ".js"
  );
  fs.writeFileSync(tmp, source);

  // Stubs stay installed; the script uses them after load too.
  Object.assign(global, stubs);

  let mod;
  try {
    mod = require(tmp);
  } finally {
    fs.unlinkSync(tmp);
  }

  // Deliver a broker message to every subscription matching topic, as the device would.
  // payload: an object (sent as JSON) or a string ("" is the empty retained message).
  // Throws if nothing subscribes: an unsubscribed topic never reaches the script.
  function deliver(topic, payload) {
    const message = typeof payload === "string" ? payload : JSON.stringify(payload);
    const matching = subscriptions.filter((s) => topicMatches(s.topic, topic));
    if (matching.length === 0) {
      throw new Error("no subscription matches " + topic + "; subscribed: " +
        subscribed.join(", "));
    }
    matching.forEach((s) => s.cb(topic, message));
  }

  // Fire each repeating timer once (one poll), and one-shot timers not yet fired.
  function runTimers() {
    timers.slice().forEach((t) => {
      if (t.fired && !t.repeat) return;
      t.fired = true;
      t.fn();
    });
  }

  // Call back every unanswered Shelly.call of `method`, in order. `reply` is the
  // result, or a function of the call's params returning it; `error` fails the call.
  // Returns how many calls were answered.
  function answer(method, reply, error) {
    let count = 0;
    calls.forEach((c) => {
      if (c.method !== method || c.answered) return;
      c.answered = true;
      count++;
      if (!c.cb) return;
      const result = typeof reply === "function" ? reply(c.params) : (reply || {});
      if (error) c.cb(null, -1, error);
      else c.cb(result, 0, "");
    });
    return count;
  }

  // Run setup as on a device whose broker is up: answer the component calls and fire the
  // setup delays until the script has subscribed and set its poll.
  function boot() {
    statuses.mqtt = statuses.mqtt || { connected: true };
    for (let i = 0; i < 10; i++) {
      let progressed = answer("Shelly.GetComponents", { components: [] }) +
        answer("Virtual.Add", {});
      timers.forEach((t) => {
        if (t.repeat || t.fired) return;
        t.fired = true;
        t.fn();
        progressed++;
      });
      if (progressed === 0) return;
    }
    throw new Error("setup did not settle");
  }

  return {
    mod, published, subscribed, calls, timers, handlers, statuses,
    deliver, runTimers, answer, boot,
  };
}

// MQTT topic filter match, with + and # wildcards.
function topicMatches(filter, topic) {
  const f = filter.split("/");
  const t = topic.split("/");
  for (let i = 0; i < f.length; i++) {
    if (f[i] === "#") return true;
    if (i >= t.length || (f[i] !== "+" && f[i] !== t[i])) return false;
  }
  return f.length === t.length;
}

// Run fn with Date.now jumped twelve days ahead, as when NTP lands after boot.
function withJumpedWallClock(fn) {
  const real = Date.now;
  Date.now = function () { return real() + 12 * 24 * 60 * 60 * 1000; };
  try {
    return fn();
  } finally {
    Date.now = real;
  }
}

// Run fn and return what it logged; the status line is only observable here.
function captureLog(fn) {
  const lines = [];
  const realLog = console.log;
  console.log = function (line) { lines.push(line); };
  try {
    fn();
  } finally {
    console.log = realLog;
  }
  return lines.join("\n");
}

module.exports = { load, captureLog, advanceClock, uptimeMs, withJumpedWallClock };
