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
};

const MIGRATION_TARGETS: MigrationTarget[] = [
  { label: 'Complaints', mrnType: 'complaint', model: ComplaintModel, field: 'complaint_number', sort: { submission_date: 1, created_on: 1 } },
  { label: 'Device Requests', mrnType: 'deviceRequest', model: DeviceMaterialIssueModel, field: 'request_number', sort: { created_at: 1 } },
  { label: 'CAPA', mrnType: 'capa', model: CapaModel, field: 'capa_id', sort: { created_at: 1 } },
  { label: 'NC', mrnType: 'nc', model: NcModel, field: 'nc_number', sort: { created_at: 1 } },
];

const missingFieldFilter = (field: string) => ({
  $or: [
    { [field]: { $exists: false } },
    { [field]: null },
    { [field]: '' },
    { [field]: '0' },
  ],
});

const migrateCollection = async (target: MigrationTarget) => {
  const docs = await target.model
    .find(missingFieldFilter(target.field))
    .sort(target.sort ?? {})
    .exec();

  if (!docs.length) {
    console.log(`${target.label}: no missing identifiers found.`);
    return 0;
  }

  console.log(`${target.label}: fixing ${docs.length} records...`);

  let updated = 0;
  for (const doc of docs) {
    const mrn = await getMrnPattern(target.mrnType);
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

  for (const target of MIGRATION_TARGETS) {
    totalUpdated += await migrateCollection(target);
  }

  console.log(`MRN identifier migration complete. Updated ${totalUpdated} records.`);
  process.exit(0);
}

migrateMrnIdentifiers().catch((error) => {
  console.error('MRN identifier migration failed:', error);
  process.exit(1);
});
