import { handleRouteError, jsonOk, readOptionalJsonBody } from "@/lib/http";
import {
  getNotificationService,
  markReadBodySchema,
  uuidSchema,
} from "@/modules/notifications";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const notificationId = uuidSchema.parse(id);
    const rawBody = await readOptionalJsonBody(request);
    const parsedBody = markReadBodySchema.parse(rawBody);

    const service = getNotificationService();
    const notification = await service.markNotificationRead(
      notificationId,
      parsedBody.userId,
    );
    return jsonOk({ notification });
  } catch (err) {
    return handleRouteError(err);
  }
}
