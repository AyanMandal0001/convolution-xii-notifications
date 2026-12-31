import { handleRouteError, jsonOk } from "@/lib/http";
import {
  getNotificationService,
  listEmailJobsQuerySchema,
} from "@/modules/notifications";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const parsed = listEmailJobsQuerySchema.parse({
      status: url.searchParams.get("status") ?? undefined,
      userId: url.searchParams.get("userId") ?? undefined,
      type: url.searchParams.get("type") ?? undefined,
      limit: url.searchParams.get("limit") ?? undefined,
    });

    const service = getNotificationService();
    const jobs = await service.listEmailJobs(parsed);
    return jsonOk({ jobs, count: jobs.length });
  } catch (err) {
    return handleRouteError(err);
  }
}
