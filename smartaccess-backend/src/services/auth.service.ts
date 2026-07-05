import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { User, IUserDocument } from "../models/User";
import { AppError } from "../utils/AppError";
import { LoginResult } from "../types";

export const loginUser = async (email: string, password: string): Promise<LoginResult> => {
  if (!email || !password) {
    throw new AppError("Email and password are required", 400);
  }

  const user = await User.findOne({ email: email.toLowerCase().trim() });
  if (!user) {
    throw new AppError("Invalid email or password", 401);
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new AppError("Invalid email or password", 401);
  }

  const token = generateToken(user);
  return { token, user: user.toJSON() as unknown as Omit<IUserDocument, "password"> };
};

export const getUserById = async (id: string): Promise<IUserDocument> => {
  const user = await User.findById(id);
  if (!user) {
    throw new AppError("User not found", 404);
  }
  return user;
};

const generateToken = (user: IUserDocument): string => {
  const secret = env.jwtSecret;
  const expiresIn = env.jwtExpiresIn;
  return jwt.sign({ id: user._id.toString(), email: user.email }, secret, {
    expiresIn,
  } as jwt.SignOptions);
};
