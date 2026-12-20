const Ajv = require("ajv");
const addFormats = require("ajv-formats");

const ajv = new Ajv({ allErrors: true });
addFormats(ajv, ["date", "date-time"]);

function removeUnsupportedKeys(dtoIn, schema, errorPrefix, warnings) {
  const unsupportedKeys = Object.keys(dtoIn).filter((key) => !Object.hasOwn(schema.properties, key));
  if (unsupportedKeys.length === 0) return;

  unsupportedKeys.forEach((key) => delete dtoIn[key]);
  warnings.push({
    code: `${errorPrefix}unsupportedKeys`,
    message: "DtoIn contains unsupported keys.",
    params: { unsupportedKeyList: unsupportedKeys.map((key) => `$.${key}`) },
  });
}

// Ajv reports paths as JSON Pointer ("/sets"), the error format uses "$.sets"
function toKeyPath(instancePath) {
  return `$${instancePath.replaceAll("/", ".")}`;
}

function buildInvalidDtoInParams(ajvErrors) {
  const params = { invalidTypeKeyMap: {}, invalidValueKeyMap: {}, missingKeyMap: {} };

  for (const { keyword, instancePath, params: ajvParams, message } of ajvErrors) {
    if (keyword === "required") {
      params.missingKeyMap[`$.${ajvParams.missingProperty}`] = message;
    } else if (keyword === "type") {
      params.invalidTypeKeyMap[toKeyPath(instancePath)] = message;
    } else {
      params.invalidValueKeyMap[toKeyPath(instancePath)] = message;
    }
  }

  return params;
}

function validateDtoIn(req, schema, errorPrefix, defaults = {}) {
  const dtoIn = { ...(req.method === "GET" ? req.query : req.body) };
  const warnings = [];

  if (typeof dtoIn.name === "string") dtoIn.name = dtoIn.name.trim();
  removeUnsupportedKeys(dtoIn, schema, errorPrefix, warnings);

  const validate = ajv.compile(schema);
  if (!validate(dtoIn)) {
    const error = {
      code: `${errorPrefix}invalidDtoIn`,
      message: "DtoIn is not valid.",
      params: buildInvalidDtoInParams(validate.errors),
    };
    return { dtoIn, warnings, error };
  }

  return { dtoIn: { ...defaults, ...dtoIn }, warnings };
}

module.exports = { validateDtoIn };
