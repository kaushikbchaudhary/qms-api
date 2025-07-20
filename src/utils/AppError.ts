export class AppError extends Error {
  status: number;
  code: string;
  errors?: { field: string; message: string }[];

  constructor(message: string, status: number, code: string, errors?: { field: string; message: string }[]) {
    super(message);
    this.status = status;
    this.code = code;
    this.errors = errors;
    
    Object.setPrototypeOf(this, AppError.prototype);
  }
}
