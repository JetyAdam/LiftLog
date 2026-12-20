const exerciseDao = require("../../dao/exercise-dao");
const { validateDtoIn } = require("../../helpers/validate-dto-in");
const { sendError, withWarnings } = require("../../helpers/errors");

const ERROR_PREFIX = "exercise/create/";

const schema = {
  type: "object",
  properties: {
    name: { type: "string", minLength: 1, maxLength: 60 },
    splitDay: { type: "string", enum: ["Push", "Pull", "Legs", "Arms", "Upper"] },
    note: { type: "string", maxLength: 200 },
  },
  required: ["name", "splitDay"],
};

async function createAbl(req, res) {
  const { dtoIn, warnings, error } = validateDtoIn(req, schema, ERROR_PREFIX);
  if (error) return sendError(res, 400, warnings, error);

  const existingExercise = await exerciseDao.findByNameAndSplitDay(dtoIn.name, dtoIn.splitDay);
  if (existingExercise) {
    return sendError(res, 400, warnings, {
      code: `${ERROR_PREFIX}exerciseAlreadyExists`,
      message: "Exercise with this name already exists in the split day.",
      params: { name: dtoIn.name, splitDay: dtoIn.splitDay },
    });
  }

  const exercise = await exerciseDao.create(dtoIn);
  res.json(withWarnings(exercise, warnings));
}

module.exports = createAbl;
