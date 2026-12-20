const exerciseDao = require("../../dao/exercise-dao");
const workoutRecordDao = require("../../dao/workout-record-dao");
const { validateDtoIn } = require("../../helpers/validate-dto-in");
const { sendError, withWarnings } = require("../../helpers/errors");
const { getExerciseStats } = require("../../helpers/stats");

const ERROR_PREFIX = "exercise/list/";

const schema = {
  type: "object",
  properties: {
    splitDay: { type: "string", enum: ["Push", "Pull", "Legs", "Arms", "Upper"] },
  },
};

async function listAbl(req, res) {
  const { dtoIn, warnings, error } = validateDtoIn(req, schema, ERROR_PREFIX);
  if (error) return sendError(res, 400, warnings, error);

  const exercises = await exerciseDao.list({ splitDay: dtoIn.splitDay });
  const workoutRecords = await workoutRecordDao.list();
  const recordsByExercise = Map.groupBy(workoutRecords, (record) => record.exerciseId);

  const itemList = exercises.map((exercise) => ({
    ...exercise,
    ...getExerciseStats(recordsByExercise.get(exercise.id) ?? []),
  }));

  res.json(withWarnings({ itemList }, warnings));
}

module.exports = listAbl;
