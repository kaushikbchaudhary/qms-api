import express from 'express';
import { successResponse } from '../../utils/httpResponse';

// module routes
// import tagRoute from '../../modules/v1/tag/routers/tag.routes';
// import faqRoute from '../../modules/v1/faq/routers/faq.routes';
// import masterRoute from '../../modules/v1/master/routers/master.routes';
// import categoryRoute from '../../modules/v1/category/routers/category.routes';
// import workflowRoute from '../../modules/v1/workflow/routers/workflow.routes';
// import imageSizeRoute from '../../modules/v1/image-size/routers/image-size.routes';
// import menuCategoryRoute from '../../modules/v1/menu-category/routers/menu-category.routes';
// import workflowStateRoute from '../../modules/v1/workflow-state/routers/workflow-state.routes';
// import formRoute from '../../modules/v1/form/routers/form.routes';
// import configurationRoute from '../../modules/v1/configuration/routers/configuration.routes';

export default () => {
  const api = express.Router();
  //   tagRoute(api);
  //   categoryRoute(api);
  //   menuCategoryRoute(api);
  //   faqRoute(api);
  //   imageSizeRoute(api);
  //   workflowStateRoute(api);
  //   workflowRoute(api);
  //   masterRoute(api);
  //   formRoute(api);
  //   configurationRoute(api);

  api.get('/', (req, res) => {
    successResponse(res, 'Welcome to QMS API v1.', {
      service: 'QMS',
      version: '1.0'
    });
  });

  return api;
}