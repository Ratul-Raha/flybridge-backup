import { destroyBusinessSession } from "@/lib/business/auth";
import { businessError, businessOk } from "@/lib/business/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  try {
    await destroyBusinessSession();
    return businessOk({ ok: true });
  } catch (error) {
    return businessError(error);
  }
}
