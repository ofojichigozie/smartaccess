export class AppError extends Error {
  public statusCode: number;
  public data: unknown;

  constructor(message: string, statusCode = 500, data: unknown = null) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.data = data;

    Object.setPrototypeOf(this, AppError.prototype);
  }
}
