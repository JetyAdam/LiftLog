const workoutRecordDao = require("../../dao/workout-record-dao");
const { validateDtoIn } = require("../../helpers/validate-dto-in");
const { sendError, withWarnings } = require("../../helpers/errors");

const ERROR_PREFIX = "workoutRecord/get/";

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

  const workoutRecord = await workoutRecordDao.get(dtoIn.id);
  if (!workoutRecord) {
    return sendError(res, 404, warnings, {
      code: `${ERROR_PREFIX}workoutRecordDoesNotExist`,
      message: "Workout record does not exist.",
      params: { id: dtoIn.id },
    });
  }

  res.json(withWarnings(workoutRecord, warnings));
}

module.exports = getAbl;
