import mongoose, { Types } from 'mongoose';

const options: mongoose.SchemaOptions = {
  timestamps: true,
  versionKey: false,
};

const userRoleSchema = new mongoose.Schema(
  {
    user: {
      type: Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    role: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
  },
  options,
);

userRoleSchema.index({ user: 1, role: 1 }, { unique: true });

export type UserRoleDocument = mongoose.InferSchemaType<typeof userRoleSchema>;

const UserRoleModel =
  mongoose.models.UserRole ?? mongoose.model('UserRole', userRoleSchema);

export default UserRoleModel;
