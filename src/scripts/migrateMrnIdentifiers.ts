import dotenv from 'dotenv';
import { connectToMongo } from '../config/mongoClient';
import { ComplaintModel } from '../models/complaintModel';
import DeviceMaterialIssueModel from '../models/deviceMaterialIssueModel';
import CapaModel from '../models/capaModel';
import NcModel from '../models/ncModel';
import { getMrnPattern } from '../services/mrnPatternService';

dotenv.config();

type MigrationTarget = {
  label: string;
  mrnType: string;
  model: any;
  field: string;
  sort?: Record<string, 1 | -1>;
  dateFields?: string[];
};

const MIGRATION_TARGETS: MigrationTarget[] = [
  {
    label: 'Complaints',
    mrnType: 'complaint',
    model: ComplaintModel,
    field: 'complaint_number',
    sort: { submission_date: 1, created_on: 1 },
    dateFields: ['submission_date', 'created_on', 'updated_on', 'created_at', 'createdAt'],
  },
  {
    label: 'Device Requests',
    mrnType: 'deviceRequest',
    model: DeviceMaterialIssueModel,
    field: 'request_number',
    sort: { created_at: 1 },
    dateFields: ['progress_metadata.requested_on', 'created_at', 'createdAt', 'updated_at'],
  },
  {
    label: 'CAPA',
    mrnType: 'capa',
    model: CapaModel,
    field: 'capa_id',
    sort: { created_at: 1 },
    dateFields: ['created_at', 'createdAt', 'updated_at'],
  },
  {
    label: 'NC',
    mrnType: 'nc',
    model: NcModel,
    field: 'nc_number',
    sort: { created_at: 1 },
    dateFields: ['created_at', 'createdAt', 'updated_at'],
  },
];

const missingFieldFilter = (field: string) => ({
  $or: [
    { [field]: { $exists: false } },
    { [field]: null },
    { [field]: '' },
    { [field]: '0' },
  ],
});

const shouldForceRewrite = () => {
  const args = process.argv.slice(2);
  if (args.includes('--force')) return true;
  const envFlag = process.env.FORCE_MRN_REWRITE;
  return envFlag === '1' || envFlag?.toLowerCase() === 'true';
};

const getNestedValue = (obj: any, path: string) => {
  return path.split('.').reduce((acc: any, key: string) => {
    if (acc === undefined || acc === null) return undefined;
    return acc[key];
  }, obj);
};

const resolveRecordDate = (doc: any, target: MigrationTarget): Date | undefined => {
  const fields = target.dateFields ?? ['created_at', 'createdAt', 'created_on', 'updated_at', 'updatedAt'];
  for (const path of fields) {
    const value = getNestedValue(doc, path);
    if (value) {
      const date = new Date(value);
      if (!isNaN(date.getTime())) {
        return date;
      }
    }
  }
  return undefined;
};

const migrateCollection = async (target: MigrationTarget, force = false) => {
  const filter = force ? {} : missingFieldFilter(target.field);
  const docs = await target.model
    .find(filter)
    .sort(target.sort ?? {})
    .exec();

  if (!docs.length) {
    console.log(`${target.label}: no ${force ? 'records to rewrite' : 'missing identifiers'} found.`);
    return 0;
  }

  console.log(`${target.label}: ${force ? 'rewriting' : 'fixing'} ${docs.length} records...`);

  let updated = 0;
  for (const doc of docs) {
    const recordDate = resolveRecordDate(doc, target);
    const mrn = await getMrnPattern(target.mrnType, null, { now: recordDate });
    doc[target.field] = mrn;

    try {
      await doc.save();
      updated += 1;
    } catch (error) {
      console.error(`${target.label}: failed to save ${doc._id} ->`, error);
    }
  }

  console.log(`${target.label}: updated ${updated}/${docs.length} records.`);
  return updated;
};

async function migrateMrnIdentifiers() {
  await connectToMongo();
  let totalUpdated = 0;
  const force = shouldForceRewrite();
  if (force) {
    console.log('Force rewrite enabled: all identifiers will be regenerated from MRN patterns.');
  }

  for (const target of MIGRATION_TARGETS) {
    totalUpdated += await migrateCollection(target, force);
  }

  console.log(`MRN identifier migration complete. Updated ${totalUpdated} records.`);
  process.exit(0);
}

migrateMrnIdentifiers().catch((error) => {
  console.error('MRN identifier migration failed:', error);
  process.exit(1);
});
