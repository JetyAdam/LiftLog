const { describe, test, beforeEach, after } = require("node:test");
const assert = require("node:assert/strict");
const {
  MISSING_ID,
  get,
  post,
  resetStorage,
  removeStorage,
  createExercise,
  createWorkoutRecord,
  expectError,
  expectWarning,
} = require("./helpers");

beforeEach(resetStorage);
after(removeStorage);

describe("exercise/create", () => {
  test("creates an exercise with a trimmed name", async () => {
    const res = await post("/exercise/create", { name: "  Bench Press ", splitDay: "Push", note: "30° incline" });

    assert.equal(res.status, 200);
    assert.match(res.body.id, /^[0-9a-f]{32}$/);
    assert.equal(res.body.name, "Bench Press");
    assert.equal(res.body.splitDay, "Push");
    assert.equal(res.body.note, "30° incline");
    assert.ok(Date.parse(res.body.createdAt));
    assert.equal(res.body.warnings, undefined);
  });

  test("reports missing, wrongly typed and invalid keys", async () => {
    const res = await post("/exercise/create", { splitDay: "Chest", note: 5 });

    const error = expectError(res, 400, "exercise/create/invalidDtoIn");
    assert.equal(error.message, "DtoIn is not valid.");
    assert.deepEqual(error.params, {
      invalidTypeKeyMap: { "$.note": "must be string" },
      invalidValueKeyMap: { "$.splitDay": "must be equal to one of the allowed values" },
      missingKeyMap: { "$.name": "must have required property 'name'" },
    });
  });

  test("rejects a name that is empty after trimming", async () => {
    const res = await post("/exercise/create", { name: "   ", splitDay: "Push" });

    const error = expectError(res, 400, "exercise/create/invalidDtoIn");
    assert.ok(error.params.invalidValueKeyMap["$.name"]);
  });

  test("removes unsupported keys and returns a warning", async () => {
    const res = await post("/exercise/create", { name: "Squat", splitDay: "Legs", foo: 1, bar: 2 });

    assert.equal(res.status, 200);
    assert.equal(res.body.foo, undefined);
    assert.deepEqual(res.body.warnings, [
      {
        code: "exercise/create/unsupportedKeys",
        message: "DtoIn contains unsupported keys.",
        params: { unsupportedKeyList: ["$.foo", "$.bar"] },
      },
    ]);
  });

  test("keeps the warning next to an error", async () => {
    const res = await post("/exercise/create", { splitDay: "Legs", foo: 1 });

    expectError(res, 400, "exercise/create/invalidDtoIn");
    expectWarning(res, "exercise/create/unsupportedKeys");
  });

  test("rejects a duplicate name in the same split day, ignoring case and spaces", async () => {
    await createExercise({ name: "Bench Press", splitDay: "Push" });

    const res = await post("/exercise/create", { name: " bench PRESS ", splitDay: "Push" });

    const error = expectError(res, 400, "exercise/create/exerciseAlreadyExists");
    assert.equal(error.message, "Exercise with this name already exists in the split day.");
    assert.deepEqual(error.params, { name: "bench PRESS", splitDay: "Push" });
  });

  test("allows the same name in another split day", async () => {
    await createExercise({ name: "Bench Press", splitDay: "Push" });

    const res = await post("/exercise/create", { name: "Bench Press", splitDay: "Upper" });

    assert.equal(res.status, 200);
  });
});

describe("exercise/get", () => {
  test("returns the exercise with record count, last record and personal best", async () => {
    const exercise = await createExercise();
    await createWorkoutRecord(exercise.id, { date: "2026-11-01", weight: 80 });
    await createWorkoutRecord(exercise.id, { date: "2026-11-08", weight: 85 });
    const newest = await createWorkoutRecord(exercise.id, { date: "2026-11-15", sets: 3, reps: 6, weight: 85 });

    const res = await get("/exercise/get", { id: exercise.id });

    assert.equal(res.status, 200);
    assert.equal(res.body.name, "Bench Press");
    assert.equal(res.body.recordCount, 3);
    assert.deepEqual(res.body.lastRecord, { id: newest.id, date: "2026-11-15", sets: 3, reps: 6, weight: 85 });
    assert.deepEqual(res.body.personalBest, { weight: 85, date: "2026-11-08" });
    assert.equal(res.body.warnings, undefined);
  });

  test("returns empty stats for an exercise without records", async () => {
    const exercise = await createExercise();

    const res = await get("/exercise/get", { id: exercise.id });

    assert.equal(res.body.recordCount, 0);
    assert.equal(res.body.lastRecord, null);
    assert.equal(res.body.personalBest, null);
  });

  test("fails for an exercise that does not exist", async () => {
    const res = await get("/exercise/get", { id: MISSING_ID });

    const error = expectError(res, 404, "exercise/get/exerciseDoesNotExist");
    assert.deepEqual(error.params, { id: MISSING_ID });
  });

  test("rejects an id that is not 32 hex characters", async () => {
    const res = await get("/exercise/get", { id: "../workoutRecordList/x" });

    const error = expectError(res, 400, "exercise/get/invalidDtoIn");
    assert.ok(error.params.invalidValueKeyMap["$.id"]);
  });

  test("warns about unsupported keys", async () => {
    const exercise = await createExercise();

    const res = await get("/exercise/get", { id: exercise.id, foo: "1" });

    assert.equal(res.status, 200);
    expectWarning(res, "exercise/get/unsupportedKeys");
  });
});

describe("exercise/list", () => {
  test("lists exercises sorted by name with stats for every exercise", async () => {
    const squat = await createExercise({ name: "Squat", splitDay: "Legs" });
    const bench = await createExercise({ name: "Bench Press", splitDay: "Push" });
    await createExercise({ name: "Arnold Press", splitDay: "Push" });
    await createWorkoutRecord(bench.id, { date: "2026-11-01", weight: 80 });
    await createWorkoutRecord(bench.id, { date: "2026-11-05", weight: 77.5 });
    await createWorkoutRecord(squat.id, { date: "2026-11-03", weight: 120 });

    const res = await get("/exercise/list");

    assert.equal(res.status, 200);
    const names = res.body.itemList.map((item) => item.name);
    assert.deepEqual(names, ["Arnold Press", "Bench Press", "Squat"]);
    const [arnold, benchItem, squatItem] = res.body.itemList;
    assert.deepEqual([arnold.recordCount, arnold.lastRecord, arnold.personalBest], [0, null, null]);
    assert.equal(benchItem.recordCount, 2);
    assert.equal(benchItem.lastRecord.date, "2026-11-05");
    assert.deepEqual(benchItem.personalBest, { weight: 80, date: "2026-11-01" });
    assert.equal(squatItem.recordCount, 1);
    assert.deepEqual(squatItem.personalBest, { weight: 120, date: "2026-11-03" });
  });

  test("filters by split day", async () => {
    await createExercise({ name: "Squat", splitDay: "Legs" });
    await createExercise({ name: "Bench Press", splitDay: "Push" });

    const res = await get("/exercise/list", { splitDay: "Legs" });

    const names = res.body.itemList.map((item) => item.name);
    assert.deepEqual(names, ["Squat"]);
  });

  test("returns an empty list when there are no exercises", async () => {
    const res = await get("/exercise/list");

    assert.deepEqual(res.body, { itemList: [] });
  });

  test("rejects an unknown split day", async () => {
    const res = await get("/exercise/list", { splitDay: "Chest" });

    const error = expectError(res, 400, "exercise/list/invalidDtoIn");
    assert.ok(error.params.invalidValueKeyMap["$.splitDay"]);
  });

  test("warns about unsupported keys", async () => {
    const res = await get("/exercise/list", { page: "2" });

    assert.equal(res.status, 200);
    assert.deepEqual(expectWarning(res, "exercise/list/unsupportedKeys").params, {
      unsupportedKeyList: ["$.page"],
    });
  });
});

describe("exercise/update", () => {
  test("updates the given attributes and keeps the rest", async () => {
    const exercise = await createExercise({ note: "flat" });

    const res = await post("/exercise/update", { id: exercise.id, note: "paused reps" });

    assert.equal(res.status, 200);
    assert.equal(res.body.note, "paused reps");
    assert.equal(res.body.name, "Bench Press");
    assert.equal(res.body.splitDay, "Push");
    assert.equal(res.body.createdAt, exercise.createdAt);
  });

  test("removes the note when it is an empty string", async () => {
    const exercise = await createExercise({ note: "flat" });

    const res = await post("/exercise/update", { id: exercise.id, note: "" });

    assert.equal(res.status, 200);
    assert.equal("note" in res.body, false);
    const stored = await get("/exercise/get", { id: exercise.id });
    assert.equal("note" in stored.body, false);
  });

  test("keeps the workout records assigned", async () => {
    const exercise = await createExercise();
    await createWorkoutRecord(exercise.id);

    await post("/exercise/update", { id: exercise.id, name: "Incline Bench Press", splitDay: "Upper" });

    const res = await get("/exercise/get", { id: exercise.id });
    assert.equal(res.body.name, "Incline Bench Press");
    assert.equal(res.body.recordCount, 1);
  });

  test("allows changing the case of its own name", async () => {
    const exercise = await createExercise({ name: "Bench Press" });

    const res = await post("/exercise/update", { id: exercise.id, name: "BENCH PRESS" });

    assert.equal(res.status, 200);
    assert.equal(res.body.name, "BENCH PRESS");
  });

  test("rejects a name used by another exercise in the same split day", async () => {
    await createExercise({ name: "Bench Press", splitDay: "Push" });
    const incline = await createExercise({ name: "Incline Press", splitDay: "Push" });

    const res = await post("/exercise/update", { id: incline.id, name: "bench press" });

    const error = expectError(res, 400, "exercise/update/exerciseAlreadyExists");
    assert.deepEqual(error.params, { name: "bench press", splitDay: "Push" });
  });

  test("checks the name against the new split day", async () => {
    await createExercise({ name: "Bench Press", splitDay: "Push" });
    const upperBench = await createExercise({ name: "Bench Press", splitDay: "Upper" });

    const res = await post("/exercise/update", { id: upperBench.id, splitDay: "Push" });

    const error = expectError(res, 400, "exercise/update/exerciseAlreadyExists");
    assert.deepEqual(error.params, { name: "Bench Press", splitDay: "Push" });
  });

  test("requires at least one attribute besides id", async () => {
    const exercise = await createExercise();

    const res = await post("/exercise/update", { id: exercise.id });

    const error = expectError(res, 400, "exercise/update/invalidDtoIn");
    assert.deepEqual(error.params.invalidValueKeyMap, { $: "must NOT have fewer than 2 properties" });
  });

  test("fails for an exercise that does not exist", async () => {
    const res = await post("/exercise/update", { id: MISSING_ID, note: "x" });

    const error = expectError(res, 404, "exercise/update/exerciseDoesNotExist");
    assert.deepEqual(error.params, { id: MISSING_ID });
  });

  test("warns about unsupported keys", async () => {
    const exercise = await createExercise();

    const res = await post("/exercise/update", { id: exercise.id, note: "x", createdAt: "2020-01-01T00:00:00.000Z" });

    assert.equal(res.status, 200);
    assert.equal(res.body.createdAt, exercise.createdAt);
    expectWarning(res, "exercise/update/unsupportedKeys");
  });
});

describe("exercise/delete", () => {
  test("deletes an exercise without workout records", async () => {
    const exercise = await createExercise();

    const res = await post("/exercise/delete", { id: exercise.id });

    assert.equal(res.status, 200);
    assert.deepEqual(res.body, {});
    const getRes = await get("/exercise/get", { id: exercise.id });
    expectError(getRes, 404, "exercise/get/exerciseDoesNotExist");
  });

  test("refuses to delete an exercise with workout records", async () => {
    const exercise = await createExercise();
    await createWorkoutRecord(exercise.id);
    await createWorkoutRecord(exercise.id);

    const res = await post("/exercise/delete", { id: exercise.id });

    assert.equal(res.status, 400);
    assert.deepEqual(res.body, {
      code: "exercise/delete/exerciseHasWorkoutRecords",
      message: "Exercise has workout records and cannot be deleted.",
      params: { id: exercise.id, workoutRecordCount: 2 },
    });
  });

  test("fails for an exercise that does not exist", async () => {
    const res = await post("/exercise/delete", { id: MISSING_ID });

    const error = expectError(res, 404, "exercise/delete/exerciseDoesNotExist");
    assert.deepEqual(error.params, { id: MISSING_ID });
  });

  test("requires an id", async () => {
    const res = await post("/exercise/delete", {});

    const error = expectError(res, 400, "exercise/delete/invalidDtoIn");
    assert.ok(error.params.missingKeyMap["$.id"]);
  });

  test("warns about unsupported keys", async () => {
    const exercise = await createExercise();

    const res = await post("/exercise/delete", { id: exercise.id, force: true });

    assert.equal(res.status, 200);
    expectWarning(res, "exercise/delete/unsupportedKeys");
  });
});
