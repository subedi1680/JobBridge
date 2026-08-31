export function removeRecommendedJob(jobs, jobId) {
  const index = jobs.findIndex((job) => job._id === jobId);

  if (index === -1) {
    return { jobs, removedJob: null, index: -1 };
  }

  return {
    jobs: jobs.filter((job) => job._id !== jobId),
    removedJob: jobs[index],
    index,
  };
}

export function restoreRecommendedJob(jobs, removedJob, index) {
  if (!removedJob || jobs.some((job) => job._id === removedJob._id)) {
    return jobs;
  }

  return [
    ...jobs.slice(0, index),
    removedJob,
    ...jobs.slice(index),
  ];
}
