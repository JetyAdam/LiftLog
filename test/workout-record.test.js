const { describe, test, beforeEach, after } = require("node:test");
const assert = require("node:assert/strict");
const { setTimeout: sleep } = require("node:timers/promises");
const {
  MISSING_ID,
  get,
  post,
  resetStorage,
  removeStorage,
  createExercise,
  workoutRecordDtoIn,
  createWorkoutRecord,
  expectError,
  expectWarning,
  tomorrow,
} = require("./helpers");
const { today } = require("../helpers/date");

beforeEach(resetStorage);
after(removeStorage);

describe("workoutRecord/create", () => {
  test("creates a record dated today by default", async () => {
    const exercise = await createExercise();

    const res = await post("/workoutRecord/create", { exerciseId: exercise.id, sets: 4, reps: 8, weight: 80 });

    assert.equal(res.status, 200);
    assert.match(res.body.id, /^[0-9a-f]{32}$/);
    assert.equal(res.body.exerciseId, exercise.id);
    assert.equal(res.body.date, today());
    assert.deepEqual([res.body.sets, res.body.reps, res.body.weight], [4, 8, 80]);
    assert.ok(Date.parse(res.body.createdAt));
    assert.equal(res.body.isPersonalBest, true);
    assert.equal(res.body.warnings, undefined);
  });

  test("accepts a past date, a note and bodyweight", async () => {
    const exercise = await createExercise({ name: "Pull-up", splitDay: "Pull" });

    const res = await post("/workoutRecord/create", {
      exerciseId: exercise.id,
      date: "2026-10-31",
      sets: 3,
      reps: 12,
      weight: 0,
      note: "last set to failure",
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.date, "2026-10-31");
    assert.equal(res.body.weight, 0);
    assert.equal(res.body.note, "last set to failure");
  });

  test("marks a personal best only when the weight beats every earlier record", async () => {
    const exercise = await createExercise();

    const first = await createWorkoutRecord(exercise.id, { weight: 80 });
    const same = await createWorkoutRecord(exercise.id, { weight: 80 });
    const lighter = await createWorkoutRecord(exercise.id, { weight: 75 });
    const heavier = await createWorkoutRecord(exercise.id, { weight: 82.5 });

    const flags = [first, same, lighter, heavier].map((record) => record.isPersonalBest);
    assert.deepEqual(flags, [true, false, false, true]);
  });

  test("validates sets, reps and weight", async () => {
    const exercise = await createExercise();
    const dtoIn = workoutRecordDtoIn(exercise.id, { sets: "4", reps: 101, weight: 80.3 });

    const res = await post("/workoutRecord/create", dtoIn);

    const error = expectError(res, 400, "workoutRecord/create/invalidDtoIn");
    assert.deepEqual(error.params, {
      invalidTypeKeyMap: { "$.sets": "must be integer" },
      invalidValueKeyMap: { "$.reps": "must be <= 100", "$.weight": "must be multiple of 0.5" },
      missingKeyMap: {},
    });
  });

  test("rejects a date that does not exist", async () => {
    const exercise = await createExercise();

    const res = await post("/workoutRecord/create", workoutRecordDtoIn(exercise.id, { date: "2026-02-30" }));

    const error = expectError(res, 400, "workoutRecord/create/invalidDtoIn");
    assert.ok(error.params.invalidValueKeyMap["$.date"]);
  });

  test("rejects a date in the future", async () => {
    const exercise = await createExercise();

    const res = await post("/workoutRecord/create", workoutRecordDtoIn(exercise.id, { date: tomorrow() }));

    const error = expectError(res, 400, "workoutRecord/create/dateInFuture");
    assert.deepEqual(error.params, { date: tomorrow(), today: today() });
  });

  test("fails for an exercise that does not exist", async () => {
    const res = await post("/workoutRecord/create", workoutRecordDtoIn(MISSING_ID));

    const error = expectError(res, 404, "workoutRecord/create/exerciseDoesNotExist");
    assert.deepEqual(error.params, { exerciseId: MISSING_ID });
  });

  test("warns about unsupported keys", async () => {
    const exercise = await createExercise();

    const res = await post("/workoutRecord/create", workoutRecordDtoIn(exercise.id, { rpe: 9 }));

    assert.equal(res.status, 200);
    assert.equal(res.body.rpe, undefined);
    assert.deepEqual(expectWarning(res, "workoutRecord/create/unsupportedKeys").params, {
      unsupportedKeyList: ["$.rpe"],
    });
  });
});

describe("workoutRecord/get", () => {
  test("returns the record", async () => {
    const exercise = await createExercise();
    const record = await createWorkoutRecord(exercise.id, { note: "easy" });

    const res = await get("/workoutRecord/get", { id: record.id });

    assert.equal(res.status, 200);
    assert.equal(res.body.id, record.id);
    assert.equal(res.body.note, "easy");
    assert.equal(res.body.isPersonalBest, undefined);
    assert.equal(res.body.warnings, undefined);
  });

  test("fails for a record that does not exist", async () => {
    const res = await get("/workoutRecord/get", { id: MISSING_ID });

    const error = expectError(res, 404, "workoutRecord/get/workoutRecordDoesNotExist");
    assert.deepEqual(error.params, { id: MISSING_ID });
  });

  test("requires an id", async () => {
    const res = await get("/workoutRecord/get");

    const error = expectError(res, 400, "workoutRecord/get/invalidDtoIn");
    assert.ok(error.params.missingKeyMap["$.id"]);
  });

  test("warns about unsupported keys", async () => {
    const exercise = await createExercise();
    const record = await createWorkoutRecord(exercise.id);

    const res = await get("/workoutRecord/get", { id: record.id, foo: "1" });

    assert.equal(res.status, 200);
    expectWarning(res, "workoutRecord/get/unsupportedKeys");
  });
});

describe("workoutRecord/list", () => {
  test("lists records by date, newest first, then by creation time", async () => {
    const exercise = await createExercise();
    const older = await createWorkoutRecord(exercise.id, { date: "2026-11-10" });
    const sameDayFirst = await createWorkoutRecord(exercise.id, { date: "2026-11-20" });
    await sleep(5);
    const sameDaySecond = await createWorkoutRecord(exercise.id, { date: "2026-11-20" });
    const middle = await createWorkoutRecord(exercise.id, { date: "2026-11-15" });

    const res = await get("/workoutRecord/list");

    assert.equal(res.status, 200);
    const ids = res.body.itemList.map((record) => record.id);
    assert.deepEqual(ids, [sameDaySecond.id, sameDayFirst.id, middle.id, older.id]);
  });

  test("filters by exercise and by an inclusive date range", async () => {
    const bench = await createExercise({ name: "Bench Press", splitDay: "Push" });
    const squat = await createExercise({ name: "Squat", splitDay: "Legs" });
    for (const date of ["2026-11-01", "2026-11-05", "2026-11-10", "2026-11-15"]) {
      await createWorkoutRecord(bench.id, { date });
    }
    await createWorkoutRecord(squat.id, { date: "2026-11-05" });

    const res = await get("/workoutRecord/list", {
      exerciseId: bench.id,
      dateFrom: "2026-11-05",
      dateTo: "2026-11-10",
    });

    assert.equal(res.status, 200);
    const dates = res.body.itemList.map((record) => record.date);
    assert.deepEqual(dates, ["2026-11-10", "2026-11-05"]);
    assert.ok(res.body.itemList.every((record) => record.exerciseId === bench.id));
  });

  test("rejects dateFrom after dateTo", async () => {
    const res = await get("/workoutRecord/list", { dateFrom: "2026-11-10", dateTo: "2026-11-01" });

    const error = expectError(res, 400, "workoutRecord/list/invalidDateRange");
    assert.deepEqual(error.params, { dateFrom: "2026-11-10", dateTo: "2026-11-01" });
  });

  test("rejects a date filter that is not YYYY-MM-DD", async () => {
    const res = await get("/workoutRecord/list", { dateFrom: "01.11.2026" });

    const error = expectError(res, 400, "workoutRecord/list/invalidDtoIn");
    assert.ok(error.params.invalidValueKeyMap["$.dateFrom"]);
  });

  test("fails for an exercise that does not exist", async () => {
    const res = await get("/workoutRecord/list", { exerciseId: MISSING_ID });

    const error = expectError(res, 404, "workoutRecord/list/exerciseDoesNotExist");
    assert.deepEqual(error.params, { exerciseId: MISSING_ID });
  });

  test("warns about unsupported keys", async () => {
    const res = await get("/workoutRecord/list", { sort: "weight" });

    assert.equal(res.status, 200);
    expectWarning(res, "workoutRecord/list/unsupportedKeys");
  });
});

describe("workoutRecord/update", () => {
  test("updates the given attributes and keeps the rest", async () => {
    const exercise = await createExercise();
    const record = await createWorkoutRecord(exercise.id, { date: "2026-11-01", sets: 4, reps: 8, weight: 80 });

    const res = await post("/workoutRecord/update", { id: record.id, reps: 10, weight: 82.5 });

    assert.equal(res.status, 200);
    assert.deepEqual([res.body.date, res.body.sets, res.body.reps, res.body.weight], ["2026-11-01", 4, 10, 82.5]);
    assert.equal(res.body.createdAt, record.createdAt);
  });

  test("removes the note when it is an empty string", async () => {
    const exercise = await createExercise();
    const record = await createWorkoutRecord(exercise.id, { note: "felt heavy" });

    const res = await post("/workoutRecord/update", { id: record.id, note: "" });

    assert.equal(res.status, 200);
    assert.equal("note" in res.body, false);
    const stored = await get("/workoutRecord/get", { id: record.id });
    assert.equal("note" in stored.body, false);
  });

  test("moves the record to another exercise", async () => {
    const bench = await createExercise({ name: "Bench Press", splitDay: "Push" });
    const incline = await createExercise({ name: "Incline Press", splitDay: "Push" });
    const record = await createWorkoutRecord(bench.id);

    const res = await post("/workoutRecord/update", { id: record.id, exerciseId: incline.id });

    assert.equal(res.status, 200);
    assert.equal((await get("/exercise/get", { id: bench.id })).body.recordCount, 0);
    assert.equal((await get("/exercise/get", { id: incline.id })).body.recordCount, 1);
  });

  test("requires at least one attribute besides id", async () => {
    const exercise = await createExercise();
    const record = await createWorkoutRecord(exercise.id);

    const res = await post("/workoutRecord/update", { id: record.id });

    const error = expectError(res, 400, "workoutRecord/update/invalidDtoIn");
    assert.ok(error.params.invalidValueKeyMap.$);
  });

  test("rejects a date in the future", async () => {
    const exercise = await createExercise();
    const record = await createWorkoutRecord(exercise.id);

    const res = await post("/workoutRecord/update", { id: record.id, date: tomorrow() });

    const error = expectError(res, 400, "workoutRecord/update/dateInFuture");
    assert.deepEqual(error.params, { date: tomorrow(), today: today() });
  });

  test("fails for a record that does not exist", async () => {
    const res = await post("/workoutRecord/update", { id: MISSING_ID, sets: 3 });

    const error = expectError(res, 404, "workoutRecord/update/workoutRecordDoesNotExist");
    assert.deepEqual(error.params, { id: MISSING_ID });
  });

  test("fails for an exercise that does not exist", async () => {
    const exercise = await createExercise();
    const record = await createWorkoutRecord(exercise.id);

    const res = await post("/workoutRecord/update", { id: record.id, exerciseId: MISSING_ID });

    const error = expectError(res, 404, "workoutRecord/update/exerciseDoesNotExist");
    assert.deepEqual(error.params, { exerciseId: MISSING_ID });
  });

  test("warns about unsupported keys", async () => {
    const exercise = await createExercise();
    const record = await createWorkoutRecord(exercise.id);

    const res = await post("/workoutRecord/update", { id: record.id, sets: 5, isPersonalBest: true });

    assert.equal(res.status, 200);
    assert.equal(res.body.isPersonalBest, undefined);
    expectWarning(res, "workoutRecord/update/unsupportedKeys");
  });
});

describe("workoutRecord/delete", () => {
  test("deletes the record", async () => {
    const exercise = await createExercise();
    const record = await createWorkoutRecord(exercise.id);

    const res = await post("/workoutRecord/delete", { id: record.id });

    assert.equal(res.status, 200);
    assert.deepEqual(res.body, {});
    const getRes = await get("/workoutRecord/get", { id: record.id });
    expectError(getRes, 404, "workoutRecord/get/workoutRecordDoesNotExist");
  });

  test("fails for a record that does not exist", async () => {
    const res = await post("/workoutRecord/delete", { id: MISSING_ID });

    const error = expectError(res, 404, "workoutRecord/delete/workoutRecordDoesNotExist");
    assert.deepEqual(error.params, { id: MISSING_ID });
  });

  test("rejects an id of the wrong type", async () => {
    const res = await post("/workoutRecord/delete", { id: 42 });

    const error = expectError(res, 400, "workoutRecord/delete/invalidDtoIn");
    assert.deepEqual(error.params.invalidTypeKeyMap, { "$.id": "must be string" });
  });

  test("warns about unsupported keys", async () => {
    const exercise = await createExercise();
    const record = await createWorkoutRecord(exercise.id);

    const res = await post("/workoutRecord/delete", { id: record.id, foo: 1 });

    assert.equal(res.status, 200);
    expectWarning(res, "workoutRecord/delete/unsupportedKeys");
  });
});
