import test from "node:test";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import { overviewPreferenceScript } from "../src/lib/overview-preference-script";

test("the parser-time preference handoff stays on this route, preserves filters and fragment, runs once and tolerates blocked storage", () => {
  function exercise(current: string, read: () => string | null) {
    const from = new URL(current, "https://fieldtrack.example");
    const calls: string[] = [];
    const context = {
      URL,
      document: { currentScript: { dataset: { preferenceKey: "fixture" } } },
      localStorage: {
        getItem: (key: string) => {
          assert.equal(key, "fixture");
          return read();
        },
      },
      location: {
        pathname: from.pathname,
        href: from.href,
        replace: (value: string) => calls.push(value),
      },
    };
    runInNewContext(overviewPreferenceScript, context);
    runInNewContext(overviewPreferenceScript, context);
    return calls;
  }
  const recent = "//foreign.invalid/try?more=1#x";
  const navigations = exercise(
    "/overview?scheduleArea=North#floor",
    () => recent,
  );
  assert.equal(navigations.length, 1);
  const target = new URL(navigations[0], "https://fieldtrack.example");
  assert.equal(target.origin, "https://fieldtrack.example");
  assert.equal(target.pathname, "/overview");
  assert.equal(target.hash, "#floor");
  assert.equal(target.searchParams.get("scheduleArea"), "North");
  assert.equal(target.searchParams.get("recentProject"), recent);
  assert.deepEqual(
    exercise("/overview?projectId=chosen", () => recent),
    [],
  );
  assert.deepEqual(
    exercise("/overview?recentProject=chosen", () => recent),
    [],
  );
  assert.deepEqual(
    exercise("/settings", () => recent),
    [],
  );
  assert.deepEqual(
    exercise("/overview", () => {
      throw Error("Storage is disabled");
    }),
    ["/overview?recentProject="],
  );
});
