const express = require("express");
const cors = require("cors");
const exerciseRouter = require("./controller/exercise");
const workoutRecordRouter = require("./controller/workoutRecord");
const { sendError } = require("./helpers/errors");

const app = express();

app.use(cors());
app.use(express.json());

app.use("/exercise", exerciseRouter);
app.use("/workoutRecord", workoutRecordRouter);

app.use((req, res) => {
  sendError(res, 404, [], {
    code: "routeNotFound",
    message: "Route not found.",
    params: { method: req.method, path: req.path },
  });
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);

  if (error.type === "entity.parse.failed") {
    return sendError(res, 400, [], { code: "invalidJson", message: "Request body is not valid JSON." });
  }

  console.error(error);
  sendError(res, 500, [], { code: "unexpectedError", message: "Unexpected server error." });
});

if (require.main === module) {
  const port = process.env.PORT || 8000;
  app.listen(port, () => console.log(`LiftLog backend listening on port ${port}`));
}

module.exports = app;
