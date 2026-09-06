const { calculateSkillMatch } = require('../ai-service/candidateRanking');
const examples = [
  { name: 'JavaScript is not Java', cv: ['JavaScript'], required: ['Java'], expected: 0 },
  { name: 'React Native is not React', cv: ['React Native'], required: ['React'], expected: 0 },
  { name: 'Documented aliases', cv: ['JS', 'Node.js'], required: ['javascript', 'nodejs'], expected: 100 },
  { name: 'Duplicates do not change weighting', cv: ['React'], required: ['React', 'react'], expected: 100 },
  { name: 'Partial coverage', cv: ['Python'], required: ['Python', 'SQL'], expected: 50 },
  { name: 'Empty CV', cv: [], required: ['React'], expected: 0 },
];
let failures = 0;
for (const example of examples) {
  const actual = calculateSkillMatch(example.cv, example.required);
  console.log(`${actual === example.expected ? 'PASS' : 'FAIL'} ${example.name}: ${actual}% (expected ${example.expected}%)`);
  if (actual !== example.expected) failures++;
}
console.log(`${examples.length - failures}/${examples.length} synthetic skill regressions passed. This is not a hiring-accuracy or fairness benchmark.`);
process.exitCode = failures ? 1 : 0;
