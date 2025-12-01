import dotenv from 'dotenv';
import { connectToMongo } from '../config/mongoClient';
import { ComplaintModel } from '../models/complaintModel';
import { buildEmbedding } from '../utils/embeddingService';

dotenv.config({ override: true, quiet: true });

const buildText = (doc: any) => {
  const parts = [
    doc.issue_details?.description,
    doc.issue_details?.replication_steps,
    doc.customer_impact,
    doc.customer_actions?.troubleshooting_description,
  ]
    .filter(Boolean)
    .join(' ');
  return parts.trim();
};

const run = async () => {
  await connectToMongo();

  const cursor = ComplaintModel.find(
    {
      issue_details: { $exists: true },
      issueVector: { $exists: false },
    },
    {
      issue_details: 1,
      customer_impact: 1,
      customer_actions: 1,
    },
  ).cursor();

  let processed = 0;
  for await (const doc of cursor) {
    const text = buildText(doc);
    if (!text) continue;

    const embedding = await buildEmbedding(text);
    if (!embedding.length) continue;

    await ComplaintModel.updateOne({ _id: doc._id }, { $set: { issueVector: embedding } });
    processed += 1;
    if (processed % 20 === 0) {
      console.log(`Updated ${processed} complaints`);
    }
  }

  console.log(`Finished. Updated ${processed} complaints.`);
  process.exit(0);
};

run().catch((err) => {
  console.error('Failed to backfill complaint vectors', err);
  process.exit(1);
});
