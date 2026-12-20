const express = require("express");
const createAbl = require("../abl/workoutRecord/create-abl");
const getAbl = require("../abl/workoutRecord/get-abl");
const listAbl = require("../abl/workoutRecord/list-abl");
const updateAbl = require("../abl/workoutRecord/update-abl");
const deleteAbl = require("../abl/workoutRecord/delete-abl");

const router = express.Router();

router.post("/create", createAbl);
router.get("/get", getAbl);
router.get("/list", listAbl);
router.post("/update", updateAbl);
router.post("/delete", deleteAbl);

module.exports = router;
