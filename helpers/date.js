// Built from local date parts: toISOString() returns the UTC date, which is off by a day around midnight.
function formatLocalDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function today() {
  return formatLocalDate(new Date());
}

module.exports = { formatLocalDate, today };
