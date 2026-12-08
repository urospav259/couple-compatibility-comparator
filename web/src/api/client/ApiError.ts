export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly requestId?: string,
    public readonly fields: { path: (string | number)[]; code: string }[] = [],
  ) {
    super(message);
    this.name = "ApiError";
  }
}
