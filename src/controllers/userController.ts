import { Request, Response } from "express";
import { createUser, getUserById } from "../services/userService";
import { successResponse } from "../utils/httpResponse";

export const createUserController = async (req: Request, res: Response) => {
  const { username, email, name } = req.body;
  const user = await createUser(username, email, name);
  successResponse(res, user, "User created successfully");
}

export const getUserController = async (req: Request, res: Response) => {
  const { id } = req.params;
  const user = await getUserById(Number(id));
  successResponse(res, user, "User retrieved successfully");
}