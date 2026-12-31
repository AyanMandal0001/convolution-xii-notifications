import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { NotificationModuleError } from "@/modules/notifications";

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: Array<{ path: string; message: string }>;
  };
}

export function jsonOk<T>(data: T, status = 200): NextResponse<T> {
  return NextResponse.json(data, { status });
}

export function jsonError(
  code: string,
  message: string,
  status: number,
  details?: Array<{ path: string; message: string }>,
): NextResponse<ApiErrorBody> {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        ...(details ? { details } : {}),
      },
    },
    { status },
  );
}

export function handleRouteError(err: unknown): NextResponse<ApiErrorBody> {
  if (err instanceof ZodError) {
    return jsonError(
      "VALIDATION_ERROR",
      "Request validation failed.",
      400,
      err.issues.map((issue) => ({
        path: issue.path.join(".") || "(root)",
        message: issue.message,
      })),
    );
  }

  if (err instanceof NotificationModuleError) {
    return jsonError(err.code, err.message, err.statusCode);
  }

  if (err instanceof SyntaxError) {
    return jsonError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  console.error("Unhandled API error:", err);
  return jsonError(
    "INTERNAL_ERROR",
    "An unexpected server error occurred. Check database connectivity and server logs.",
    500,
  );
}

export async function readOptionalJsonBody(request: Request): Promise<unknown> {
  const raw = await request.text();
  if (!raw.trim()) {
    return undefined;
  }
  return JSON.parse(raw);
}
