import mongoose, { Types } from 'mongoose';

const options: mongoose.SchemaOptions = {
  timestamps: true,
  versionKey: false,
};

const rolePermissionSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    permission: {
      type: Types.ObjectId,
      ref: 'Permission',
      required: true,
      index: true,
    },
  },
  options,
);

rolePermissionSchema.index({ role: 1, permission: 1 }, { unique: true });

export type RolePermissionDocument = mongoose.InferSchemaType<typeof rolePermissionSchema>;

const RolePermissionModel =
  mongoose.models.RolePermission ??
  mongoose.model('RolePermission', rolePermissionSchema);

export default RolePermissionModel;
