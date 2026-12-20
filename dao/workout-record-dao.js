const fs = require("fs/promises");
const { mkdirSync } = require("fs");
const path = require("path");
const crypto = require("crypto");

const storageRoot = process.env.STORAGE_DIR || path.join(__dirname, "storage");
const folderPath = path.join(storageRoot, "workoutRecordList");

mkdirSync(folderPath, { recursive: true });

function getFilePath(id) {
  return path.join(folderPath, `${id}.json`);
}

function compareNewestFirst(a, b) {
  return b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);
}

async function writeWorkoutRecord(workoutRecord) {
  await fs.writeFile(getFilePath(workoutRecord.id), JSON.stringify(workoutRecord, null, 2));
}

async function create(workoutRecord) {
  const newWorkoutRecord = {
    id: crypto.randomBytes(16).toString("hex"),
    ...workoutRecord,
    createdAt: new Date().toISOString(),
  };
  await writeWorkoutRecord(newWorkoutRecord);
  return newWorkoutRecord;
}

async function get(id) {
  try {
    const content = await fs.readFile(getFilePath(id), "utf8");
    return JSON.parse(content);
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

async function list(filter = {}) {
  const { exerciseId, dateFrom, dateTo } = filter;
  const fileNames = await fs.readdir(folderPath);
  const ids = fileNames
    .filter((fileName) => fileName.endsWith(".json"))
    .map((fileName) => path.basename(fileName, ".json"));
  // get() returns null for a file deleted after readdir, so those are skipped
  const workoutRecords = (await Promise.all(ids.map(get))).filter(Boolean);

  // ISO dates (YYYY-MM-DD) compare correctly as strings
  return workoutRecords
    .filter((record) => !exerciseId || record.exerciseId === exerciseId)
    .filter((record) => !dateFrom || record.date >= dateFrom)
    .filter((record) => !dateTo || record.date <= dateTo)
    .sort(compareNewestFirst);
}

async function update(workoutRecord) {
  const current = await get(workoutRecord.id);
  if (!current) return null;

  const updated = { ...current, ...workoutRecord };
  if (workoutRecord.note === "") delete updated.note;

  await writeWorkoutRecord(updated);
  return updated;
}

async function remove(id) {
  await fs.rm(getFilePath(id), { force: true });
  return {};
}

module.exports = {
  create,
  get,
  list,
  update,
  remove,
};
