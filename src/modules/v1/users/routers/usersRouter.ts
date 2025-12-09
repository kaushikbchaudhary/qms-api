import { Router } from 'express';
import * as usersController from '../controllers/usersController';
import { userSignatureUpload } from '../../../../helpers/uploadFile';
import { validateRequest } from "../../../../middleware/validateRequest";
import {RequestOTPBody} from "../validators/auth";
import {authenticate} from "../../../../middleware/auth";
import {CreateUserBody} from "../validators/userSchema";
import { UpdatePasswordBody } from "../validators/password";
import { attachPermissions, authorize } from '../../../../middleware/permissions';
// import { complaintAttachment } from '../validators';

const router = Router();

router.post('/',
    validateRequest({
        body: CreateUserBody
    }),
    authenticate,
    attachPermissions,
    usersController.createUsers);
router.post('/list', attachPermissions, usersController.listUsers);
router.post('/signature', authenticate, attachPermissions, userSignatureUpload, usersController.uploadSignature);
router.get('/signature', authenticate, attachPermissions, usersController.getSignature);
router.delete('/signature', authenticate, attachPermissions, usersController.deleteSignature);

router.get('/:id', attachPermissions, usersController.getUserById);
router.patch('/:id', authenticate, attachPermissions, usersController.updateUserById);
router.patch(
    '/:id/password',
    authenticate,
    attachPermissions,
    validateRequest({ body: UpdatePasswordBody }),
    usersController.updatePassword
);
router.delete('/deleteMe', authenticate, attachPermissions, usersController.deleteMe);
router.delete('/deleteMe/:id', authenticate, attachPermissions, usersController.deleteMe);
router.delete('/:id', authenticate, attachPermissions, usersController.deleteMe);

// router.post('/', complaintController.createComplaint);
// router.post('/list', complaintController.listComplaint);
// router.post('/complaint-attachment', complaintAttachmentUpload, complaintController.handleAttachmentUpload);

// router.get('/complaint-attachment', validateRequest({ query: complaintAttachment.GetAttachmentSchema }), complaintController.getComplaintAttachment);


export default router;
