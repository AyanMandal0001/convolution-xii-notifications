import { handleRouteError, jsonOk, readOptionalJsonBody } from "@/lib/http";
import {
  getNotificationService,
  retryEmailJobSchema,
  uuidSchema,
} from "@/modules/notifications";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const jobId = uuidSchema.parse(id);
    const rawBody = await readOptionalJsonBody(request);
    const parsed = retryEmailJobSchema.parse(rawBody);

    const service = getNotificationService();
    const job = await service.retryEmailJob(jobId, parsed);
    return jsonOk({ job });
  } catch (err) {
    return handleRouteError(err);
  }
}
