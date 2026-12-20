const exerciseDao = require("../../dao/exercise-dao");
const workoutRecordDao = require("../../dao/workout-record-dao");
const { validateDtoIn } = require("../../helpers/validate-dto-in");
const { sendError, withWarnings } = require("../../helpers/errors");

const ERROR_PREFIX = "workoutRecord/list/";

const schema = {
  type: "object",
  properties: {
    exerciseId: { type: "string", pattern: "^[0-9a-f]{32}$" },
    dateFrom: { type: "string", format: "date" },
    dateTo: { type: "string", format: "date" },
  },
};

async function listAbl(req, res) {
  const { dtoIn, warnings, error } = validateDtoIn(req, schema, ERROR_PREFIX);
  if (error) return sendError(res, 400, warnings, error);

  if (dtoIn.dateFrom && dtoIn.dateTo && dtoIn.dateFrom > dtoIn.dateTo) {
    return sendError(res, 400, warnings, {
      code: `${ERROR_PREFIX}invalidDateRange`,
      message: "dateFrom cannot be after dateTo.",
      params: { dateFrom: dtoIn.dateFrom, dateTo: dtoIn.dateTo },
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

  const itemList = await workoutRecordDao.list(dtoIn);
  res.json(withWarnings({ itemList }, warnings));
}

module.exports = listAbl;
