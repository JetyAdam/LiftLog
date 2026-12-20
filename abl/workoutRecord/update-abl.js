const exerciseDao = require("../../dao/exercise-dao");
const workoutRecordDao = require("../../dao/workout-record-dao");
const { validateDtoIn } = require("../../helpers/validate-dto-in");
const { sendError, withWarnings } = require("../../helpers/errors");
const { today } = require("../../helpers/date");

const ERROR_PREFIX = "workoutRecord/update/";

const schema = {
  type: "object",
  properties: {
    id: { type: "string", pattern: "^[0-9a-f]{32}$" },
    exerciseId: { type: "string", pattern: "^[0-9a-f]{32}$" },
    date: { type: "string", format: "date" },
    sets: { type: "integer", minimum: 1, maximum: 20 },
    reps: { type: "integer", minimum: 1, maximum: 100 },
    weight: { type: "number", minimum: 0, maximum: 500, multipleOf: 0.5 },
    note: { type: "string", maxLength: 200 },
  },
  required: ["id"],
  minProperties: 2,
};

async function updateAbl(req, res) {
  const { dtoIn, warnings, error } = validateDtoIn(req, schema, ERROR_PREFIX);
  if (error) return sendError(res, 400, warnings, error);

  const workoutRecord = await workoutRecordDao.get(dtoIn.id);
  if (!workoutRecord) {
    return sendError(res, 404, warnings, {
      code: `${ERROR_PREFIX}workoutRecordDoesNotExist`,
      message: "Workout record does not exist.",
      params: { id: dtoIn.id },
    });
  }

  const currentDate = today();
  if (dtoIn.date && dtoIn.date > currentDate) {
    return sendError(res, 400, warnings, {
      code: `${ERROR_PREFIX}dateInFuture`,
      message: "Date cannot be in the future.",
      params: { date: dtoIn.date, today: currentDate },
    });
  }

  if (dtoIn.exerciseId) {
    const exercise = await exerciseDao.get(dtoIn.exerciseId);
    if (!exercise) {
      return sendError(res, 404, warnings, {
        code: `${ERROR_PREFIX}exerciseDoesNotExist`,
        message: "Exercise does not exist.",
        params: { exerciseId: dtoIn.exerciseId },
      });
    }
  }

  const updatedWorkoutRecord = await workoutRecordDao.update(dtoIn);
  res.json(withWarnings(updatedWorkoutRecord, warnings));
}

module.exports = updateAbl;
