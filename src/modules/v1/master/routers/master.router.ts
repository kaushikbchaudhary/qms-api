import { Router } from "express";
import { masterLookupController } from '../controllers/master.controller';
import { asyncHandler } from '../../../../utils/asyncHandler';

const router = Router();

router.get("/lookup", asyncHandler(masterLookupController));

export default router;
