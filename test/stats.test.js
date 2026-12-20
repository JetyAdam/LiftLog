const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const { getExerciseStats, isPersonalBest } = require("../helpers/stats");

function record(id, date, weight, createdAt = `${date}T18:00:00.000Z`) {
  return { id, exerciseId: "e".repeat(32), date, sets: 4, reps: 8, weight, createdAt };
}

describe("getExerciseStats", () => {
  test("returns zero records and no last record or personal best", () => {
    assert.deepEqual(getExerciseStats([]), { recordCount: 0, lastRecord: null, personalBest: null });
  });

  test("takes the newest date as the last record, then the latest createdAt", () => {
    const records = [
      record("a", "2026-11-20", 80, "2026-11-20T17:00:00.000Z"),
      record("b", "2026-11-22", 70, "2026-11-22T08:00:00.000Z"),
      record("c", "2026-11-22", 75, "2026-11-22T09:30:00.000Z"),
      record("d", "2026-11-21", 90, "2026-11-23T10:00:00.000Z"),
    ];

    const { recordCount, lastRecord } = getExerciseStats(records);

    assert.equal(recordCount, 4);
    assert.deepEqual(lastRecord, { id: "c", date: "2026-11-22", sets: 4, reps: 8, weight: 75 });
  });

  test("takes the highest weight as the personal best and the earliest date on a tie", () => {
    const records = [
      record("a", "2026-11-15", 100),
      record("b", "2026-11-01", 90),
      record("c", "2026-11-08", 100),
      record("d", "2026-11-20", 95),
    ];

    assert.deepEqual(getExerciseStats(records).personalBest, { weight: 100, date: "2026-11-08" });
  });
});

describe("isPersonalBest", () => {
  test("is true for the first record of an exercise", () => {
    assert.equal(isPersonalBest(20, []), true);
  });

  test("is true only when the weight is higher than every existing record", () => {
    const records = [record("a", "2026-11-01", 80), record("b", "2026-11-08", 85)];

    assert.equal(isPersonalBest(87.5, records), true);
    assert.equal(isPersonalBest(85, records), false);
    assert.equal(isPersonalBest(60, records), false);
  });
});
