/** Same style as frontend `formatDate` / JobCard "Posted …" */
function formatPostedDate(postedAt) {
  if (!postedAt) return null;
  const d = new Date(postedAt);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

module.exports = { formatPostedDate };