import { requireBusinessSession } from "@/lib/business/auth";
import { getOverviewReport } from "@/lib/business/reports";
import { businessError, businessOk } from "@/lib/business/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const actor = await requireBusinessSession();
    return businessOk(await getOverviewReport(actor));
  } catch (error) {
    return businessError(error);
  }
}
