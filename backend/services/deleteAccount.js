const mongoose = require('mongoose');
const User = require('../models/User');

// Delete a connected hiring record graph in one transaction, including GridFS chunks.
// Requires a replica set. Failure rolls back every collection; no success on partial deletion.
async function deleteAccount(userId) {
  await mongoose.connection.transaction(async (session) => {
    const user = await User.findById(userId).session(session);
    if (!user) return;
    const db = mongoose.connection.db;
    const jobs = await db.collection('jobs').find({ company: user._id }, { session, projection: { _id: 1 } }).toArray();
    const jobIds = jobs.map((job) => job._id);
    const applicationFilter = { $or: [{ applicant: user._id }, { employer: user._id }, { job: { $in: jobIds } }] };
    const applications = await db.collection('applications').find(applicationFilter, { session, projection: { _id: 1, job: 1 } }).toArray();
    const applicationIds = applications.map((application) => application._id);
    const conversations = await db.collection('conversations').find({ $or: [
      { 'participants.jobSeeker': user._id }, { 'participants.employer': user._id }, { applicationId: { $in: applicationIds } },
    ] }, { session, projection: { _id: 1 } }).toArray();
    const conversationIds = conversations.map((conversation) => conversation._id);
    const attachmentFilter = { $or: [{ uploaderId: user._id }, { conversationId: { $in: conversationIds } }] };
    const attachments = await db.collection('attachments').find(attachmentFilter, { session, projection: { gridFsFileId: 1 } }).toArray();
    const fileIds = attachments.map((attachment) => attachment.gridFsFileId);
    const deletes = [
      ['attachments.chunks', { files_id: { $in: fileIds } }], ['attachments.files', { _id: { $in: fileIds } }],
      ['attachments', attachmentFilter], ['messages', { $or: [{ senderId: user._id }, { conversationId: { $in: conversationIds } }] }],
      ['conversations', { _id: { $in: conversationIds } }],
      ['notifications', { $or: [{ recipient: user._id }, { sender: user._id }, { 'data.jobId': { $in: jobIds } }, { 'data.applicationId': { $in: applicationIds } }] }],
      ['savedjobs', { $or: [{ user: user._id }, { job: { $in: jobIds } }] }],
      ['profileviews', { $or: [{ viewer: user._id }, { profileOwner: user._id }, { 'metadata.jobId': { $in: jobIds } }] }],
      ['jobreports', { $or: [{ reporter: user._id }, { reviewedBy: user._id }, { job: { $in: jobIds } }] }],
      ['passwordresets', { userId: user._id }], ['emailverifications', { email: user.email }],
      ['applications', applicationFilter], ['jobs', { _id: { $in: jobIds } }], ['users', { _id: user._id }],
    ];
    for (const [collection, filter] of deletes) await db.collection(collection).deleteMany(filter, { session });
    // Keep surviving jobs' counters aligned after a seeker removes their applications.
    for (const jobId of new Set(applications.map((application) => String(application.job)))) {
      const id = new mongoose.Types.ObjectId(jobId);
      const count = await db.collection('applications').countDocuments({ job: id, status: { $ne: 'withdrawn' } }, { session });
      await db.collection('jobs').updateOne({ _id: id }, { $set: { applicationCount: count } }, { session });
    }
  });
}
module.exports = deleteAccount;
