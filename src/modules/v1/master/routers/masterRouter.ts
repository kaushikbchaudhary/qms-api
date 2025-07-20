import { Router } from "express";
import { masterLookupController } from '../controllers/masterController';
import { asyncHandler } from '../../../../utils/asyncHandler';
import { validateRequest } from "../../../../middleware/validateRequest";
import { masterLookup } from "../validators";

const router = Router();

router.get("/lookup", validateRequest({ query: masterLookup.QuerySchema}), asyncHandler(masterLookupController));

export default router;
