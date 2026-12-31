import { handleRouteError, jsonOk, readOptionalJsonBody } from "@/lib/http";
import {
  getNotificationService,
  markAllReadSchema,
} from "@/modules/notifications";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request) {
  try {
    const rawBody = await readOptionalJsonBody(request);
    const parsed = markAllReadSchema.parse(rawBody ?? {});
    const service = getNotificationService();
    const result = await service.markAllNotificationsRead(parsed.userId);
    return jsonOk(result);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(request: Request) {
  return PATCH(request);
}
