const exerciseDao = require("../../dao/exercise-dao");
const workoutRecordDao = require("../../dao/workout-record-dao");
const { validateDtoIn } = require("../../helpers/validate-dto-in");
const { sendError, withWarnings } = require("../../helpers/errors");
const { getExerciseStats } = require("../../helpers/stats");

const ERROR_PREFIX = "exercise/get/";

const schema = {
  type: "object",
  properties: {
    id: { type: "string", pattern: "^[0-9a-f]{32}$" },
  },
  required: ["id"],
};

async function getAbl(req, res) {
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
  res.json(withWarnings({ ...exercise, ...getExerciseStats(workoutRecords) }, warnings));
}

module.exports = getAbl;
