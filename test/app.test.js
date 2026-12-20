const { test, beforeEach, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const request = require("supertest");
const { app, get, resetStorage, removeStorage, expectError } = require("./helpers");

beforeEach(resetStorage);
after(removeStorage);

test("returns 404 for an unknown route", async () => {
  const res = await get("/exercise/archive");

  assert.equal(res.status, 404);
  assert.deepEqual(res.body, {
    code: "routeNotFound",
    message: "Route not found.",
    params: { method: "GET", path: "/exercise/archive" },
  });
});

test("returns 400 for a body that is not valid JSON", async () => {
  const res = await request(app).post("/exercise/create").set("Content-Type", "application/json").send(`{"name":`);

  expectError(res, 400, "invalidJson");
});

test("returns 500 with a generic message and logs the details", async (t) => {
  const logError = t.mock.method(console, "error", () => {});
  await fs.rm(path.join(process.env.STORAGE_DIR, "exerciseList"), { recursive: true });

  const res = await get("/exercise/list");

  const error = expectError(res, 500, "unexpectedError");
  assert.equal(error.message, "Unexpected server error.");
  assert.deepEqual(error.params, {});
  assert.equal(logError.mock.callCount(), 1);
});
