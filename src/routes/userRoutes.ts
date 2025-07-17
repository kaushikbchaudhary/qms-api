import { Router } from "express";
import { createUserController, getUserController } from "../controllers/userController";
import { asyncHandler } from "../utils/asyncHandler";

const router = Router();

router.post("/", asyncHandler(createUserController));
router.get("/:id", asyncHandler(getUserController));

export default router;