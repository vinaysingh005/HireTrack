import mongoose from 'mongoose';

const categorySkillSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: ['job_category', 'internship_category', 'skill'], required: true, index: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

categorySkillSchema.index({ kind: 1, name: 1 }, { unique: true });

export const CategorySkill = mongoose.model('CategorySkill', categorySkillSchema);
