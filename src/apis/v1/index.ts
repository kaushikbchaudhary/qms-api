import express from 'express';
import masterRouter from '../../modules/v1/master/routers/master.router';
import { successResponse } from '../../utils/httpResponse';

export default () => {
  const api = express.Router();

  // Mount routes
  api.use('/master', masterRouter);

  api.get('/', (req, res) => {
    successResponse(res, 'Welcome to QMS API v1.', {
      service: 'QMS',
      version: '1.0'
    });
  });

  return api;
}