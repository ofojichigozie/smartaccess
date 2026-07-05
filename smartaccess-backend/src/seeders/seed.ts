import mongoose from "mongoose";
import { User } from "../models/User";
import { Pin } from "../models/Pin";
import connectDB from "../config/database";
import logger from "../utils/logger";

const DEFAULT_PIN = "101010";
const DEFAULT_ADMIN = {
  name: "Admin",
  email: "admin@smartaccess.dev",
  password: "Admin@Pass123",
};

const seed = async (): Promise<void> => {
  await connectDB();
  logger.info("Connected to MongoDB for seeding");

  // ── Admin user ──────────────────────────────────────────────────────────────
  const existingAdmin = await User.findOne({ email: DEFAULT_ADMIN.email });

  let adminId: mongoose.Types.ObjectId;

  if (existingAdmin) {
    logger.info("Admin user already exists — skipping user creation");
    adminId = existingAdmin._id as mongoose.Types.ObjectId;
  } else {
    const admin = await User.create({
      name: DEFAULT_ADMIN.name,
      email: DEFAULT_ADMIN.email,
      password: DEFAULT_ADMIN.password,
    });
    adminId = admin._id as mongoose.Types.ObjectId;
    logger.info(`Admin user created: ${admin.email}`);
  }

  // ── Initial PIN ─────────────────────────────────────────────────────────────
  const existingPin = await Pin.findOne();

  if (existingPin) {
    logger.info("PIN already exists — skipping PIN creation");
  } else {
    await Pin.create({ pin: DEFAULT_PIN, updatedBy: adminId });
    logger.info(`Initial PIN set to: ${DEFAULT_PIN} (CHANGE THIS IMMEDIATELY)`);
  }

  await mongoose.disconnect();
  logger.info("Seeding complete");
};

seed().catch((err) => {
  logger.error("Seeding failed:", err);
  process.exit(1);
});
