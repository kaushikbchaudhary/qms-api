import mongoose from 'mongoose';

const options: mongoose.SchemaOptions = {
  timestamps: true,
  versionKey: false,
};

const permissionSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    active: {
      type: Boolean,
      default: true,
    },
  },
  options,
);

export type PermissionDocument = mongoose.InferSchemaType<typeof permissionSchema>;

const PermissionModel =
  mongoose.models.Permission ?? mongoose.model('Permission', permissionSchema);

export default PermissionModel;
