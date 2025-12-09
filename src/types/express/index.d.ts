import 'express-serve-static-core';

declare module 'express-serve-static-core' {
  interface Request {
    userPermissions?: string[];
    authSessionId?: string;
    tokenPayload?: any;
  }
}
