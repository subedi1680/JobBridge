const keys = ["search", "location", "jobType", "workMode", "experienceLevel", "category", "minSalary", "maxSalary", "salaryCurrency", "salaryPeriod", "postedWithin"];
export function readJobFilters(params) {
  const filters = Object.fromEntries(keys.map(key => [key, params.get(key) || ""]));
  const page = Number(params.get("page"));
  return { ...filters, page: Number.isSafeInteger(page) && page > 0 ? page : 1, limit: 12 };
}
export function writeJobFilters(filters) {
  return new URLSearchParams(Object.entries(filters).filter(([key, value]) => (keys.includes(key) || key === "page") && value !== "" && value != null));
}
