import { Router } from 'express';
import * as usersController from '../controllers/usersController';
import { userSignatureUpload } from '../../../../helpers/uploadFile';
import { validateRequest } from "../../../../middleware/validateRequest";
import {RequestOTPBody} from "../validators/auth";
import {authenticate} from "../../../../middleware/auth";
import {CreateUserBody} from "../validators/userSchema";
import { UpdatePasswordBody } from "../validators/password";
// Permissions middleware removed for user routes (legacy role-based access applies)
// import { complaintAttachment } from '../validators';

const router = Router();

router.post('/',
    validateRequest({
        body: CreateUserBody
    }),
    authenticate,
    usersController.createUsers);
router.post('/list', usersController.listUsers);
router.post('/signature', authenticate, userSignatureUpload, usersController.uploadSignature);
router.get('/signature', authenticate, usersController.getSignature);
router.delete('/signature', authenticate, usersController.deleteSignature);

router.get('/:id', usersController.getUserById);
router.patch('/:id', authenticate, usersController.updateUserById);
router.patch(
    '/:id/password',
    authenticate,
    validateRequest({ body: UpdatePasswordBody }),
    usersController.updatePassword
);
router.delete('/deleteMe', authenticate, usersController.deleteMe);
router.delete('/deleteMe/:id', authenticate, usersController.deleteMe);
router.delete('/:id', authenticate, usersController.deleteMe);

// router.post('/', complaintController.createComplaint);
// router.post('/list', complaintController.listComplaint);
// router.post('/complaint-attachment', complaintAttachmentUpload, complaintController.handleAttachmentUpload);

// router.get('/complaint-attachment', validateRequest({ query: complaintAttachment.GetAttachmentSchema }), complaintController.getComplaintAttachment);


export default router;
