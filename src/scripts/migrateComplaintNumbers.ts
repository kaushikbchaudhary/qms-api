import dotenv from 'dotenv';
import { connectToMongo } from '../config/mongoClient';
import { ComplaintModel } from '../models/complaintModel';

dotenv.config();

type ComplaintDoc = {
  _id: string;
  complaint_number?: string | null;
  submission_date?: Date | string | null;
  created_on?: Date | string | null;
  updated_on?: Date | string | null;
};

const pad = (value: number) => String(value).padStart(2, '0');

const buildDatePrefix = (input?: Date | string | null) => {
  const baseDate = input ? new Date(input) : new Date();
  const day = pad(baseDate.getDate());
  const month = pad(baseDate.getMonth() + 1);
  const year = String(baseDate.getFullYear());
  return `${day}${month}${year}`;
};

async function migrateComplaintNumbers() {
  await connectToMongo();

  const complaints = await ComplaintModel.find({}, { complaint_number: 1, submission_date: 1, created_on: 1, updated_on: 1 })
    .sort({ submission_date: 1, created_on: 1 })
    .lean<ComplaintDoc[]>()
    .exec();

  console.log(`Found ${complaints.length} complaints to evaluate`);

  const usedNumbers = new Set<string>(
    complaints
      .map((c) => (c.complaint_number ? String(c.complaint_number) : ''))
      .filter(Boolean),
  );

  const perDayCounters: Record<string, number> = {};
  const updates: any[] = [];

  for (const complaint of complaints) {
    const datePrefix = buildDatePrefix(complaint.submission_date ?? complaint.created_on ?? complaint.updated_on);

    let nextCounter = (perDayCounters[datePrefix] ?? 0) + 1;
    let candidate = `${datePrefix}${String(nextCounter).padStart(4, '0')}`;

    while (usedNumbers.has(candidate)) {
      nextCounter += 1;
      candidate = `${datePrefix}${String(nextCounter).padStart(4, '0')}`;
    }

    perDayCounters[datePrefix] = nextCounter;

    if (complaint.complaint_number === candidate) {
      continue;
    }

    updates.push({
      updateOne: {
        filter: { _id: complaint._id },
        update: { $set: { complaint_number: candidate } },
      },
    });
    usedNumbers.add(candidate);
  }

  if (updates.length === 0) {
    console.log('No complaint numbers needed updates.');
    process.exit(0);
  }

  console.log(`Applying ${updates.length} updates...`);
  const result = await ComplaintModel.bulkWrite(updates);
  console.log('Update summary:', {
    matched: result.matchedCount,
    modified: result.modifiedCount,
  });
  process.exit(0);
}

migrateComplaintNumbers().catch((error) => {
  console.error('Migration failed:', error);
  process.exit(1);
});
