import mongoose, { Schema, Document, Types } from "mongoose";
import { AccessSource, AccessStatus } from "../types";

export interface IAccessLogDocument extends Document {
  source: AccessSource;
  status: AccessStatus;
  triggeredBy?: Types.ObjectId;
  ipAddress?: string;
  note?: string;
  createdAt: Date;
}

const accessLogSchema = new Schema<IAccessLogDocument>(
  {
    source: {
      type: String,
      enum: ["hardware", "webapp"],
      required: true,
    },
    status: {
      type: String,
      enum: ["success", "failed"],
      required: true,
    },
    triggeredBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    ipAddress: {
      type: String,
      default: null,
    },
    note: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

accessLogSchema.index({ createdAt: -1 });
accessLogSchema.index({ source: 1, status: 1 });

export const AccessLog = mongoose.model<IAccessLogDocument>("AccessLog", accessLogSchema);
