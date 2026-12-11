import { connectDB, disconnectDB } from '../config/db.js';
import { StudentProfile } from '../models/StudentProfile.js';
import { Job } from '../models/Job.js';
import { Application } from '../models/Application.js';
import { Company } from '../models/Company.js';
import { User } from '../models/User.js';

/**
 * Non-destructive database audit for legacy records.
 * Never modifies, deletes, or resets any documents.
 * Always back up with `mongodump --uri="$MONGODB_URI" --out=./backup` before running any manual migration.
 */
export async function inspectLegacyData() {
  const rawProfiles = await StudentProfile.collection
    .find({}, { projection: { _id: 1, user: 1, 'education.cgpa': 1, 'education.percentage': 1 } })
    .toArray();

  const legacyStringNumericProfiles = [];
  const invalidNumericProfiles = [];

  for (const p of rawProfiles) {
    for (const [field, maxVal] of [
      ['cgpa', 10],
      ['percentage', 100],
    ]) {
      const val = p.education?.[field];
      if (val === undefined || val === null || val === '') continue;
      if (typeof val === 'string') {
        const trimmed = val.trim();
        if (/^\d+(\.\d+)?$/.test(trimmed) && Number(trimmed) <= maxVal) {
          legacyStringNumericProfiles.push({ profileId: p._id.toString(), field, value: val });
        } else {
          invalidNumericProfiles.push({ profileId: p._id.toString(), field, value: val });
        }
      } else if (typeof val !== 'number' || Number.isNaN(val) || val < 0 || val > maxVal) {
        invalidNumericProfiles.push({ profileId: p._id.toString(), field, value: val });
      }
    }
  }

  const [expiredActiveJobsCount, jobsMissingAnnualizedCount] = await Promise.all([
    Job.countDocuments({ status: 'active', deadline: { $lt: new Date() } }),
    Job.countDocuments({ 'compensation.annualizedMax': { $exists: false } }),
  ]);

  const [userIds, companyIds, jobIds] = await Promise.all([
    User.distinct('_id'),
    Company.distinct('_id'),
    Job.distinct('_id'),
  ]);
  const userSet = new Set(userIds.map((id) => id.toString()));
  const companySet = new Set(companyIds.map((id) => id.toString()));
  const jobSet = new Set(jobIds.map((id) => id.toString()));

  const apps = await Application.find().select('_id job company recruiter student').lean();
  const orphanedApplications = apps
    .filter(
      (a) =>
        !jobSet.has(a.job?.toString()) ||
        !companySet.has(a.company?.toString()) ||
        !userSet.has(a.recruiter?.toString()) ||
        !userSet.has(a.student?.toString())
    )
    .map((a) => a._id.toString());

  return {
    backupReminder: 'Run mongodump before applying any manual migration script.',
    totalProfilesScanned: rawProfiles.length,
    legacyStringNumericProfiles,
    invalidNumericProfiles,
    expiredActiveJobsCount,
    jobsMissingAnnualizedCount,
    orphanedApplications,
  };
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/')}`) {
  connectDB()
    .then(() => inspectLegacyData())
    .then((report) => {
      console.log(JSON.stringify(report, null, 2));
    })
    .finally(() => disconnectDB());
}
