import type { z } from "zod";

export class ApiError extends Error {
  constructor(
    public status: 400 | 401 | 403 | 404 | 409 | 413 | 422 | 426 | 429 | 500 | 501 | 502 | 503 | 504,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export const badRequest = (message: string, code = "bad_request") => new ApiError(400, code, message);
export const unauthorized = (message = "Necesitás iniciar sesión") => new ApiError(401, "unauthorized", message);
export const notFound = (message = "No encontrado") => new ApiError(404, "not_found", message);
export const conflict = (message: string, code = "conflict") => new ApiError(409, code, message);

export function parse<T extends z.ZodType>(schema: T, data: unknown): z.infer<T> {
  const result = schema.safeParse(data);
  if (!result.success) {
    const first = result.error.issues[0];
    throw badRequest(first ? `${first.path.join(".") || "body"}: ${first.message}` : "Datos inválidos", "validation");
  }
  return result.data;
}
