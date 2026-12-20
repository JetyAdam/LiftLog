const exerciseDao = require("../../dao/exercise-dao");
const workoutRecordDao = require("../../dao/workout-record-dao");
const { validateDtoIn } = require("../../helpers/validate-dto-in");
const { sendError, withWarnings } = require("../../helpers/errors");

const ERROR_PREFIX = "exercise/delete/";

const schema = {
  type: "object",
  properties: {
    id: { type: "string", pattern: "^[0-9a-f]{32}$" },
  },
  required: ["id"],
};

async function deleteAbl(req, res) {
  const { dtoIn, warnings, error } = validateDtoIn(req, schema, ERROR_PREFIX);
  if (error) return sendError(res, 400, warnings, error);

  const exercise = await exerciseDao.get(dtoIn.id);
  if (!exercise) {
    return sendError(res, 404, warnings, {
      code: `${ERROR_PREFIX}exerciseDoesNotExist`,
      message: "Exercise does not exist.",
      params: { id: dtoIn.id },
    });
  }

  const workoutRecords = await workoutRecordDao.list({ exerciseId: exercise.id });
  if (workoutRecords.length > 0) {
    return sendError(res, 400, warnings, {
      code: `${ERROR_PREFIX}exerciseHasWorkoutRecords`,
      message: "Exercise has workout records and cannot be deleted.",
      params: { id: exercise.id, workoutRecordCount: workoutRecords.length },
    });
  }

  await exerciseDao.remove(exercise.id);
  res.json(withWarnings({}, warnings));
}

module.exports = deleteAbl;
