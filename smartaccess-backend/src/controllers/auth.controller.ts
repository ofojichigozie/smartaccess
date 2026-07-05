import { Request, Response, NextFunction } from "express";
import { loginUser, getUserById } from "../services/auth.service";
import { AuthenticatedRequest } from "../types";

export const login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { email, password } = req.body;
    const result = await loginUser(email, password);

    res.status(200).json({
      status: "success",
      message: "Login successful",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const getMe = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = await getUserById(req.user!.id);

    res.status(200).json({
      status: "success",
      message: "User fetched",
      data: { user: user.toJSON() },
    });
  } catch (error) {
    next(error);
  }
};
