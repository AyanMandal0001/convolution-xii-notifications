import { handleRouteError, jsonOk } from "@/lib/http";
import {
  getNotificationService,
  statsQuerySchema,
} from "@/modules/notifications";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const parsed = statsQuerySchema.parse({
      userId: url.searchParams.get("userId") ?? undefined,
    });

    const service = getNotificationService();
    const stats = await service.getStats(parsed.userId);
    return jsonOk(stats);
  } catch (err) {
    return handleRouteError(err);
  }
}
