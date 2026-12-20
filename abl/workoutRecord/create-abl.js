const exerciseDao = require("../../dao/exercise-dao");
const workoutRecordDao = require("../../dao/workout-record-dao");
const { validateDtoIn } = require("../../helpers/validate-dto-in");
const { sendError, withWarnings } = require("../../helpers/errors");
const { isPersonalBest } = require("../../helpers/stats");
const { today } = require("../../helpers/date");

const ERROR_PREFIX = "workoutRecord/create/";

const schema = {
  type: "object",
  properties: {
    exerciseId: { type: "string", pattern: "^[0-9a-f]{32}$" },
    date: { type: "string", format: "date" },
    sets: { type: "integer", minimum: 1, maximum: 20 },
    reps: { type: "integer", minimum: 1, maximum: 100 },
    weight: { type: "number", minimum: 0, maximum: 500, multipleOf: 0.5 },
    note: { type: "string", maxLength: 200 },
  },
  required: ["exerciseId", "sets", "reps", "weight"],
};

async function createAbl(req, res) {
  const currentDate = today();
  const { dtoIn, warnings, error } = validateDtoIn(req, schema, ERROR_PREFIX, { date: currentDate });
  if (error) return sendError(res, 400, warnings, error);

  if (dtoIn.date > currentDate) {
    return sendError(res, 400, warnings, {
      code: `${ERROR_PREFIX}dateInFuture`,
      message: "Date cannot be in the future.",
      params: { date: dtoIn.date, today: currentDate },
    });
  }

  const exercise = await exerciseDao.get(dtoIn.exerciseId);
  if (!exercise) {
    return sendError(res, 404, warnings, {
      code: `${ERROR_PREFIX}exerciseDoesNotExist`,
      message: "Exercise does not exist.",
      params: { exerciseId: dtoIn.exerciseId },
    });
  }

  const existingRecords = await workoutRecordDao.list({ exerciseId: exercise.id });
  const isNewPersonalBest = isPersonalBest(dtoIn.weight, existingRecords);

  const workoutRecord = await workoutRecordDao.create(dtoIn);
  res.json(withWarnings({ ...workoutRecord, isPersonalBest: isNewPersonalBest }, warnings));
}

module.exports = createAbl;
