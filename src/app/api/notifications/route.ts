import { handleRouteError, jsonOk } from "@/lib/http";
import {
  getNotificationService,
  listNotificationsQuerySchema,
} from "@/modules/notifications";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const parsed = listNotificationsQuerySchema.parse({
      userId: url.searchParams.get("userId") ?? undefined,
      type: url.searchParams.get("type") ?? undefined,
      unreadOnly: url.searchParams.get("unreadOnly") ?? undefined,
      limit: url.searchParams.get("limit") ?? undefined,
    });

    const service = getNotificationService();
    const result = await service.listNotifications(parsed);
    return jsonOk(result);
  } catch (err) {
    return handleRouteError(err);
  }
}
