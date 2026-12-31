import { handleRouteError, jsonOk, readOptionalJsonBody } from "@/lib/http";
import {
  getNotificationService,
  processEmailJobsSchema,
} from "@/modules/notifications";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const rawBody = await readOptionalJsonBody(request);
    const parsed = processEmailJobsSchema.parse(rawBody);
    const service = getNotificationService();
    const result = await service.processQueuedEmailJobs(parsed);
    return jsonOk(result);
  } catch (err) {
    return handleRouteError(err);
  }
}
