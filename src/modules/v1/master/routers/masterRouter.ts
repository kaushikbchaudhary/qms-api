import { Router } from "express";
import * as masterController from '../controllers/masterController';
import { asyncHandler } from '../../../../utils/asyncHandler';
import { validateRequest } from "../../../../middleware/validateRequest";
import { masterLookup } from "../validators";

const router = Router();

router.get("/lookup", validateRequest({ query: masterLookup.QuerySchema }), asyncHandler(masterController.lookupMaster));

export default router;
