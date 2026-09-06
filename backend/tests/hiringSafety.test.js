jest.mock('../ai-service/embeddingService', () => ({ calculateSimilarity: async () => 50 }));
const { calculateSkillMatch } = require('../ai-service/candidateRanking');
const Application = require('../models/Application');
const { buildJobFilters } = require('../utils/jobFilters');
test('skill aliases match exactly without substring false positives', () => {
  expect(calculateSkillMatch(['JavaScript'], ['Java'])).toBe(0);
  expect(calculateSkillMatch(['React Native'], ['React'])).toBe(0);
  expect(calculateSkillMatch(['JS', 'Node.js'], ['javascript', 'nodejs'])).toBe(100);
  expect(calculateSkillMatch(['React'], ['React', 'react'])).toBe(100);
});
test('application unique partial index excludes withdrawn records', () => {
  const index = Application.schema.indexes().find(([, options]) => options.unique);
  expect(index[0]).toEqual({ job: 1, applicant: 1 });
  expect(index[1].partialFilterExpression.status.$in).toContain('pending');
  expect(index[1].partialFilterExpression.status.$in).not.toContain('withdrawn');
});
test('search is literal and salary/date filters use consistent units', () => {
  const filters = buildJobFilters({ search: 'C++ (a+)+$', location: 'a.*', minSalary: '10', maxSalary: '20', salaryCurrency: 'USD', salaryPeriod: 'yearly', postedWithin: '7' }, new Date('2026-09-05T00:00:00Z'));
  expect(new RegExp(filters.$or[0].title.$regex).test('C++ (a+)+$')).toBe(true);
  expect(filters.location.$regex).toBe('a\\.\\*');
  expect(filters['salary.max']).toEqual({ $gte: 10 });
  expect(filters['salary.min']).toEqual({ $lte: 20 });
  expect(filters.createdAt.$gte.toISOString()).toBe('2026-08-29T00:00:00.000Z');
});
