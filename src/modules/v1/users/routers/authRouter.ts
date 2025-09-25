import { Router } from 'express';
import {validateRequest} from "../../../../middleware/validateRequest";
import {RequestOTPBody, VerifyOTPBody, LoginWithPasswordBody} from "../validators/auth";
import authController from "../controllers/authController";
import {authenticate} from "../../../../middleware/auth";

const router = Router();

router.post(
    '/otp/request',
    validateRequest({
        body: RequestOTPBody
    }),
    authController.requestOTP
);

router.post(
    '/otp/verify',
    validateRequest({
        body: VerifyOTPBody
    }),
    authController.verifyOTP
);

router.post(
    '/login',
    validateRequest({
        body: LoginWithPasswordBody
    }),
    authController.loginWithPassword
);

router.get('/logout',authenticate, authController.logout);


export default router;
