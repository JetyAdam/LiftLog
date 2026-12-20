const express = require("express");
const createAbl = require("../abl/exercise/create-abl");
const getAbl = require("../abl/exercise/get-abl");
const listAbl = require("../abl/exercise/list-abl");
const updateAbl = require("../abl/exercise/update-abl");
const deleteAbl = require("../abl/exercise/delete-abl");

const router = express.Router();

router.post("/create", createAbl);
router.get("/get", getAbl);
router.get("/list", listAbl);
router.post("/update", updateAbl);
router.post("/delete", deleteAbl);

module.exports = router;
