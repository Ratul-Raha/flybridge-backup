import { getBusinessSession } from "@/lib/business/auth";
import { businessError, businessOk } from "@/lib/business/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return businessOk(await getBusinessSession());
  } catch (error) {
    return businessError(error);
  }
}
