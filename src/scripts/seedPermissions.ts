import mongoose from 'mongoose';
import config from '../utils/config';
import PermissionModel from '../models/permissionModel';
import RolePermissionModel from '../models/rolePermissionModel';
import { ensurePermissionsSeeded, resetRolePermissionCache } from '../utils/permissionRegistry';
import fs from 'fs';
import path from 'path';

type RolePermissionMap = Record<string, string[]>;

const resolveDataFile = (filename: string) => {
  const candidates = [
    path.resolve(process.cwd(), filename),
    path.resolve(process.cwd(), '..', filename),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error(`Unable to locate ${filename}`);
};

const loadRolePermissionMap = (): RolePermissionMap => {
  const file = resolveDataFile('role_permissions_map.json');
  const contents = fs.readFileSync(file, 'utf8');
  return JSON.parse(contents) as RolePermissionMap;
};

const connect = async () => {
  await mongoose.connect(config.db.uri);
  console.log('Connected to MongoDB');
};

const seedPermissions = async () => {
  await ensurePermissionsSeeded();
  const roleMap = loadRolePermissionMap();
  const permissionDocs = await PermissionModel.find({ active: true }).lean();
  const permissionIdByKey = new Map<string, any>();
  permissionDocs.forEach((doc: any) => {
    permissionIdByKey.set(doc.key, doc._id);
  });

  const bulkOps: any[] = [];
  Object.entries(roleMap).forEach(([role, keys]) => {
    keys.forEach((key) => {
      const permissionId = permissionIdByKey.get(key);
      if (!permissionId) return;
      bulkOps.push({
        updateOne: {
          filter: { role, permission: permissionId },
          update: { $setOnInsert: { role, permission: permissionId } },
          upsert: true,
        },
      });
    });
  });

  if (bulkOps.length) {
    await RolePermissionModel.bulkWrite(bulkOps);
  }
  console.log(`Seeded ${bulkOps.length} role-permission pairs`);
  resetRolePermissionCache();
};

const run = async () => {
  try {
    await connect();
    await seedPermissions();
    console.log('Permission seeding completed.');
  } catch (error) {
    console.error('Seeding failed:', error);
  } finally {
    await mongoose.disconnect();
  }
};

run();
