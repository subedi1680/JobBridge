// Read-only by default. Applying an index never deletes or rewrites application records.
const mongoose = require('mongoose');
const Application = require('../models/Application');
async function check() {
  require('dotenv').config();
  await mongoose.connect(process.env.MONGODB_URI, { autoIndex: false, autoCreate: false });
  try {
    const [keys, options] = Application.schema.indexes().find(([, index]) => index.name === 'unique_live_application');
    const duplicates = await Application.aggregate([
      { $match: options.partialFilterExpression },
      { $group: { _id: { job: '$job', applicant: '$applicant' }, count: { $sum: 1 }, applicationIds: { $push: '$_id' } } },
      { $match: { count: { $gt: 1 } } },
    ]);
    if (duplicates.length) {
      console.error(JSON.stringify({ duplicateGroups: duplicates }, null, 2));
      throw new Error('Resolve duplicate live applications manually before creating the unique index. No records changed.');
    }
    if (process.argv.includes('--apply')) {
      await Application.collection.createIndex(keys, options);
      console.log('Unique live application index created.');
    } else console.log('No duplicate live applications. Run with --apply during deployment to create the index.');
  } finally { await mongoose.disconnect(); }
}
if (require.main === module) check().catch((error) => { console.error(error.message); process.exitCode = 1; });
