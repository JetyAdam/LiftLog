const exerciseDao = require("../../dao/exercise-dao");
const { validateDtoIn } = require("../../helpers/validate-dto-in");
const { sendError, withWarnings } = require("../../helpers/errors");

const ERROR_PREFIX = "exercise/update/";

const schema = {
  type: "object",
  properties: {
    id: { type: "string", pattern: "^[0-9a-f]{32}$" },
    name: { type: "string", minLength: 1, maxLength: 60 },
    splitDay: { type: "string", enum: ["Push", "Pull", "Legs", "Arms", "Upper"] },
    note: { type: "string", maxLength: 200 },
  },
  required: ["id"],
  minProperties: 2,
};

async function updateAbl(req, res) {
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

  if ("name" in dtoIn || "splitDay" in dtoIn) {
    const name = dtoIn.name ?? exercise.name;
    const splitDay = dtoIn.splitDay ?? exercise.splitDay;
    const existingExercise = await exerciseDao.findByNameAndSplitDay(name, splitDay);

    if (existingExercise && existingExercise.id !== exercise.id) {
      return sendError(res, 400, warnings, {
        code: `${ERROR_PREFIX}exerciseAlreadyExists`,
        message: "Exercise with this name already exists in the split day.",
        params: { name, splitDay },
      });
    }
  }

  const updatedExercise = await exerciseDao.update(dtoIn);
  res.json(withWarnings(updatedExercise, warnings));
}

module.exports = updateAbl;
