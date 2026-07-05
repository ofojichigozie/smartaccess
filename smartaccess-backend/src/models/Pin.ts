import mongoose, { Schema, Document, Types } from "mongoose";
import bcrypt from "bcryptjs";

export interface IPinDocument extends Document {
  pin: string;
  updatedBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
  comparePin(candidatePin: string): Promise<boolean>;
}

const pinSchema = new Schema<IPinDocument>(
  {
    pin: {
      type: String,
      required: true,
    },
    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

pinSchema.pre("save", async function (next) {
  if (!this.isModified("pin")) return next();
  const salt = await bcrypt.genSalt(12);
  this.pin = await bcrypt.hash(this.pin, salt);
  next();
});

pinSchema.methods.comparePin = async function (candidatePin: string): Promise<boolean> {
  return bcrypt.compare(candidatePin, this.pin);
};

// Only one active pin document is maintained (upsert pattern)
export const Pin = mongoose.model<IPinDocument>("Pin", pinSchema);
