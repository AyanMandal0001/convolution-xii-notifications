import { handleRouteError, jsonOk } from "@/lib/http";
import { getNotificationService } from "@/modules/notifications";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const service = getNotificationService();
    const [users, teams] = await Promise.all([
      service.listUsers(),
      service.listTeams(),
    ]);
    return jsonOk({ users, teams });
  } catch (err) {
    return handleRouteError(err);
  }
}
