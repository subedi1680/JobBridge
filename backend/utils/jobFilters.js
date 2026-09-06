const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function buildJobFilters(query, now = new Date()) {
  const filters = { status: 'active', $and: [{ $or: [{ applicationDeadline: null }, { applicationDeadline: { $gt: now } }] }] };
  if (query.search) filters.$or = ['title', 'description', 'skills', 'companyName'].map((key) => ({ [key]: { $regex: escapeRegex(query.search), $options: 'i' } }));
  if (query.location) filters.location = { $regex: escapeRegex(query.location), $options: 'i' };
  for (const key of ['jobType', 'workMode', 'experienceLevel', 'category']) if (query[key]) filters[key] = query[key];
  if (query.minSalary !== undefined) filters['salary.max'] = { $gte: Number(query.minSalary) };
  if (query.maxSalary !== undefined) filters['salary.min'] = { $lte: Number(query.maxSalary) };
  if (query.salaryCurrency) filters['salary.currency'] = query.salaryCurrency;
  if (query.salaryPeriod) filters['salary.period'] = query.salaryPeriod;
  if (query.postedWithin) filters.createdAt = { $gte: new Date(now.getTime() - Number(query.postedWithin) * 86400000) };
  return filters;
}
module.exports = { buildJobFilters, escapeRegex };
