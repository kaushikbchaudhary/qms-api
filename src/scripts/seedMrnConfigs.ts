import dotenv from 'dotenv';
import { connectToMongo } from '../config/mongoClient';
import { createMrnConfig, getMrnConfigByType } from '../services/mrnPatternService';

dotenv.config();

const DEFAULT_CONFIGS = [
  { mrnType: 'complaint', pattern: 'CMP-[DD][MM][YY]-[SQN]', sequence_no_size: 4 },
  { mrnType: 'deviceRequest', pattern: 'DMR-[DD][MM][YY]-[SQN]', sequence_no_size: 4 },
  { mrnType: 'capa', pattern: 'CAPA-[DD][MM][YY]-[SQN]', sequence_no_size: 4 },
  { mrnType: 'nc', pattern: 'NC-[DD][MM][YY]-[SQN]', sequence_no_size: 4 },
];

async function seedMrnConfigs() {
  await connectToMongo();

  for (const config of DEFAULT_CONFIGS) {
    try {
      await getMrnConfigByType(config.mrnType);
      console.log(`MRN config for type "${config.mrnType}" already exists. Skipping.`);
    } catch (err: any) {
      console.log(`Creating MRN config for type "${config.mrnType}"...`);
      await createMrnConfig(config);
    }
  }

  console.log('MRN config seeding complete.');
  process.exit(0);
}

seedMrnConfigs().catch((error) => {
  console.error('Failed to seed MRN configs:', error);
  process.exit(1);
});
