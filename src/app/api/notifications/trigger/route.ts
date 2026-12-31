import { handleRouteError, jsonOk, readOptionalJsonBody } from "@/lib/http";
import {
  getNotificationService,
  triggerNotificationSchema,
} from "@/modules/notifications";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const rawBody = await readOptionalJsonBody(request);
    const parsed = triggerNotificationSchema.parse(rawBody ?? {});
    const service = getNotificationService();
    const result = await service.triggerNotification(parsed);
    return jsonOk(result, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
