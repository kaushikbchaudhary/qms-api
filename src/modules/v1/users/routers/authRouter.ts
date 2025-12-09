import { Router } from 'express';
import {validateRequest} from "../../../../middleware/validateRequest";
import {RequestOTPBody, VerifyOTPBody, LoginWithPasswordBody, ForgotPasswordBody, ResetPasswordBody, RefreshSessionBody} from "../validators/auth";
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

router.post(
    '/password/forgot',
    validateRequest({ body: ForgotPasswordBody }),
    authController.requestPasswordReset
);

router.post(
    '/password/reset',
    validateRequest({ body: ResetPasswordBody }),
    authController.resetPassword
);

router.post(
    '/refresh',
    validateRequest({ body: RefreshSessionBody }),
    authController.refresh
);

router.get('/logout',authenticate, authController.logout);
router.post('/logoutAll', authenticate, authController.logoutAll);
router.delete('/logoutDevice/:sessionId', authenticate, authController.logoutDevice);
router.get('/sessions', authenticate, authController.listSessions);
router.delete('/sessions/:sessionId', authenticate, authController.logoutDevice);
router.delete('/sessions', authenticate, authController.logoutAll);


export default router;
