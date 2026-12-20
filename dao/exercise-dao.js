const fs = require("fs/promises");
const { mkdirSync } = require("fs");
const path = require("path");
const crypto = require("crypto");

const storageRoot = process.env.STORAGE_DIR || path.join(__dirname, "storage");
const folderPath = path.join(storageRoot, "exerciseList");

mkdirSync(folderPath, { recursive: true });

function getFilePath(id) {
  return path.join(folderPath, `${id}.json`);
}

function normalizeName(name) {
  return name.trim().toLowerCase();
}

async function writeExercise(exercise) {
  await fs.writeFile(getFilePath(exercise.id), JSON.stringify(exercise, null, 2));
}

async function create(exercise) {
  const newExercise = {
    id: crypto.randomBytes(16).toString("hex"),
    ...exercise,
    createdAt: new Date().toISOString(),
  };
  await writeExercise(newExercise);
  return newExercise;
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

async function findByNameAndSplitDay(name, splitDay) {
  const normalizedName = normalizeName(name);
  const exercises = await list({ splitDay });
  return exercises.find((exercise) => normalizeName(exercise.name) === normalizedName) ?? null;
}

async function list(filter = {}) {
  const fileNames = await fs.readdir(folderPath);
  const ids = fileNames
    .filter((fileName) => fileName.endsWith(".json"))
    .map((fileName) => path.basename(fileName, ".json"));
  // get() returns null for a file deleted after readdir, so those are skipped
  const exercises = (await Promise.all(ids.map(get))).filter(Boolean);

  return exercises
    .filter((exercise) => !filter.splitDay || exercise.splitDay === filter.splitDay)
    .sort((a, b) => a.name.localeCompare(b.name));
}

async function update(exercise) {
  const current = await get(exercise.id);
  if (!current) return null;

  const updated = { ...current, ...exercise };
  if (exercise.note === "") delete updated.note;

  await writeExercise(updated);
  return updated;
}

async function remove(id) {
  await fs.rm(getFilePath(id), { force: true });
  return {};
}

module.exports = {
  create,
  get,
  findByNameAndSplitDay,
  list,
  update,
  remove,
};
