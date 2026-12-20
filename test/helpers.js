const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

// Has to be set before the app is loaded, because the DAOs read it on load.
process.env.STORAGE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "liftlog-test-"));

const request = require("supertest");
const app = require("../app");
const { formatLocalDate } = require("../helpers/date");

const MISSING_ID = "0".repeat(32);

function get(url, query = {}) {
  return request(app).get(url).query(query);
}

function post(url, body = {}) {
  return request(app).post(url).send(body);
}

async function resetStorage() {
  for (const folder of ["exerciseList", "workoutRecordList"]) {
    const folderPath = path.join(process.env.STORAGE_DIR, folder);
    await fs.promises.rm(folderPath, { recursive: true, force: true });
    await fs.promises.mkdir(folderPath);
  }
}

async function removeStorage() {
  await fs.promises.rm(process.env.STORAGE_DIR, { recursive: true, force: true });
}

async function createExercise(attributes = {}) {
  const res = await post("/exercise/create", { name: "Bench Press", splitDay: "Push", ...attributes });
  assert.equal(res.status, 200);
  return res.body;
}

function workoutRecordDtoIn(exerciseId, attributes = {}) {
  return { exerciseId, date: "2026-11-01", sets: 4, reps: 8, weight: 80, ...attributes };
}

async function createWorkoutRecord(exerciseId, attributes = {}) {
  const res = await post("/workoutRecord/create", workoutRecordDtoIn(exerciseId, attributes));
  assert.equal(res.status, 200);
  return res.body;
}

function expectError(res, status, code) {
  assert.equal(res.status, status);
  assert.equal(res.body.code, code);
  return res.body;
}

function expectWarning(res, code) {
  const warning = res.body.warnings?.find((item) => item.code === code);
  assert.ok(warning, `expected warning ${code}`);
  return warning;
}

function tomorrow() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  return formatLocalDate(date);
}

module.exports = {
  app,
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
};
