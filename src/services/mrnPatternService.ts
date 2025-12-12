import { ClientSession } from 'mongoose';
import { DEFAULT_SEQUENCE_SIZE } from '../constants/mrn';
import MrnConfigModel from '../models/mrnConfigModel';
import { createError } from '../utils/createError';

const SEQUENCE_TOKEN = '[SQN]';

export const normalizeMrnType = (mrnType?: string | null): string | null => {
  if (!mrnType || typeof mrnType !== 'string') {
    return null;
  }
  return mrnType.trim().toLowerCase();
};

export const computeNextSequence = (current: number, size: number) => {
  const max = Math.pow(10, size) - 1;
  const next = current + 1;
  return next > max ? 1 : next;
};

export const formatMrnFromPattern = (
  pattern: string,
  sequence: number,
  size: number,
  now = new Date(),
) => {
  const day = String(now.getDate()).padStart(2, '0');
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const fullYear = String(now.getFullYear());
  const shortYear = fullYear.slice(-2);
  const paddedSequence = String(sequence % Math.pow(10, size)).padStart(size, '0');

  return pattern
    .replace(/\[DD\]/g, day)
    .replace(/\[MM\]/g, month)
    .replace(/\[YY\]/g, shortYear)
    .replace(/\[YYYY\]/g, fullYear)
    .replace(/\[SQN\]/g, paddedSequence);
};

const assertPatternHasSequence = (pattern: string) => {
  if (!pattern.includes(SEQUENCE_TOKEN)) {
    throw createError('MRN_PATTERN_INVALID', 'MRN pattern must include [SQN].');
  }
};

const getSequenceUpdatePipeline = () => ([
  {
    $set: {
      sequence_no_size: { $ifNull: ['$sequence_no_size', DEFAULT_SEQUENCE_SIZE] },
      current_sequence_no: {
        $let: {
          vars: {
            size: { $ifNull: ['$sequence_no_size', DEFAULT_SEQUENCE_SIZE] },
            current: { $ifNull: ['$current_sequence_no', 0] },
          },
          in: {
            $let: {
              vars: {
                next: { $add: ['$$current', 1] },
                max: { $subtract: [{ $pow: [10, '$$size'] }, 1] },
              },
              in: {
                $cond: [{ $gt: ['$$next', '$$max'] }, 1, '$$next'],
              },
            },
          },
        },
      },
    },
  },
]);

export const getMrnPattern = async (
  mrnType: string,
  session?: ClientSession | null,
  options?: { now?: Date },
) => {
  const normalized = normalizeMrnType(mrnType);
  if (!normalized) {
    throw createError('MRN_TYPE_REQUIRED');
  }

  const updatedConfig = await MrnConfigModel.findOneAndUpdate(
    { mrnType: normalized },
    getSequenceUpdatePipeline(),
    {
      new: true,
      session: session ?? undefined,
    },
  );

  if (!updatedConfig) {
    throw createError('MRN_CONFIG_NOT_FOUND');
  }

  assertPatternHasSequence(updatedConfig.pattern);

  const now = options?.now ?? new Date();
  return formatMrnFromPattern(
    updatedConfig.pattern,
    updatedConfig.current_sequence_no ?? 0,
    updatedConfig.sequence_no_size ?? DEFAULT_SEQUENCE_SIZE,
    now,
  );
};

export const listMrnConfigs = async () => {
  const docs = await MrnConfigModel.find()
    .sort({ mrnType: 1 })
    .lean()
    .exec();
  return docs;
};

export const getMrnConfigByType = async (mrnType: string) => {
  const normalized = normalizeMrnType(mrnType);
  if (!normalized) {
    throw createError('MRN_TYPE_REQUIRED');
  }

  const doc = await MrnConfigModel.findOne({ mrnType: normalized }).lean();
  if (!doc) {
    throw createError('MRN_CONFIG_NOT_FOUND');
  }
  return doc;
};

export const createMrnConfig = async (payload: {
  mrnType: string;
  pattern: string;
  sequence_no_size?: number;
  current_sequence_no?: number;
  created_by?: any;
}) => {
  const normalized = normalizeMrnType(payload.mrnType);
  if (!normalized) {
    throw createError('MRN_TYPE_REQUIRED');
  }

  assertPatternHasSequence(payload.pattern);

  const existing = await MrnConfigModel.findOne({ mrnType: normalized });
  if (existing) {
    throw createError('INVALID_INPUT', `MRN config already exists for type "${normalized}".`);
  }

  const doc = await MrnConfigModel.create({
    ...payload,
    mrnType: normalized,
    sequence_no_size: payload.sequence_no_size ?? DEFAULT_SEQUENCE_SIZE,
    current_sequence_no: payload.current_sequence_no ?? 0,
  });

  return doc.toObject();
};

export const updateMrnConfig = async (mrnType: string, payload: {
  pattern?: string;
  sequence_no_size?: number;
  current_sequence_no?: number;
  updated_by?: any;
}) => {
  const normalized = normalizeMrnType(mrnType);
  if (!normalized) {
    throw createError('MRN_TYPE_REQUIRED');
  }

  if (payload.pattern) {
    assertPatternHasSequence(payload.pattern);
  }

  const doc = await MrnConfigModel.findOneAndUpdate(
    { mrnType: normalized },
    {
      $set: {
        ...(payload.pattern ? { pattern: payload.pattern } : {}),
        ...(typeof payload.sequence_no_size === 'number' ? { sequence_no_size: payload.sequence_no_size } : {}),
        ...(typeof payload.current_sequence_no === 'number' ? { current_sequence_no: payload.current_sequence_no } : {}),
        ...(payload.updated_by ? { updated_by: payload.updated_by } : {}),
      },
    },
    {
      new: true,
      runValidators: true,
    },
  ).lean();

  if (!doc) {
    throw createError('MRN_CONFIG_NOT_FOUND');
  }

  return doc;
};

export const deleteMrnConfig = async (mrnType: string) => {
  const normalized = normalizeMrnType(mrnType);
  if (!normalized) {
    throw createError('MRN_TYPE_REQUIRED');
  }

  const result = await MrnConfigModel.deleteOne({ mrnType: normalized });
  if (result.deletedCount === 0) {
    throw createError('MRN_CONFIG_NOT_FOUND');
  }
};
