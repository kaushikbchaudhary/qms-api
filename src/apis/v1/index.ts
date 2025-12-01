import express from 'express';
import masterRouter from '../../modules/v1/master/routers/masterRouter';
import complaintRouter from '../../modules/v1/complaint/routers/complaintRouter';
import usersRouter from "../../modules/v1/users/routers/usersRouter";
import { successResponse } from '../../utils/httpResponse';
import authRouter from "../../modules/v1/users/routers/authRouter";
import notificationRouter from "../../modules/v1/notification/routers/notificationRouter";
import siteConfigRouter from "../../modules/v1/siteConfig/routers/siteConfigRouter";
import deviceMaterialIssueRouter from "../../modules/v1/deviceMaterialIssue/routers/deviceMaterialIssueRouter";
import capaRouter from "../../modules/v1/capa/routers/capaRouter";
import ncRouter from "../../modules/v1/nc/routers/ncRouter";
import deviceLifecycleRouter from "../../modules/v1/deviceLifecycle/routers/deviceLifecycleRouter";
import textRouter from "../../modules/v1/text/routers/textRouter";
import contextRouter from "../../modules/v1/context/routers/contextRouter";

export default () => {
  const api = express.Router();

  // Mount routes
  api.use('/master', masterRouter);
  api.use('/complaint', complaintRouter);
  api.use('/device-issue', deviceMaterialIssueRouter);
  api.use('/capa', capaRouter);
  api.use('/nc', ncRouter);
  api.use('/device-lifecycle', deviceLifecycleRouter);
  api.use('/users', usersRouter);
  api.use('/auth', authRouter);
  api.use('/notifications', notificationRouter);
  api.use('/site-config', siteConfigRouter);
  api.use('/text', textRouter);
  api.use('/context', contextRouter);

  api.get('/', (req, res) => {
    successResponse(res, 'Welcome to QMS API v1.', {
      service: 'QMS',
      version: '1.0'
    });
  });

  return api;
}
