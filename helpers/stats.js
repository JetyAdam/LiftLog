function compareNewestFirst(a, b) {
  return b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);
}

// On equal weight the earlier date wins, because that is when the best was first reached.
function isBetterResult(record, best) {
  return record.weight > best.weight || (record.weight === best.weight && record.date < best.date);
}

function getLastRecord(workoutRecords) {
  if (workoutRecords.length === 0) return null;

  const [newest] = workoutRecords.toSorted(compareNewestFirst);
  const { id, date, sets, reps, weight } = newest;
  return { id, date, sets, reps, weight };
}

function getPersonalBest(workoutRecords) {
  if (workoutRecords.length === 0) return null;

  const best = workoutRecords.reduce((currentBest, record) =>
    isBetterResult(record, currentBest) ? record : currentBest,
  );
  return { weight: best.weight, date: best.date };
}

function getExerciseStats(workoutRecords) {
  return {
    recordCount: workoutRecords.length,
    lastRecord: getLastRecord(workoutRecords),
    personalBest: getPersonalBest(workoutRecords),
  };
}

// Matching the current best is not a new personal best, it has to be beaten.
function isPersonalBest(weight, workoutRecords) {
  return workoutRecords.every((record) => record.weight < weight);
}

module.exports = { getExerciseStats, isPersonalBest };
