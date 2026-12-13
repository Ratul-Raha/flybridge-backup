import "server-only";

import { connectDb } from "@/lib/db";
import { Affiliate } from "@/lib/models/affiliate";
import { AffiliateConversion } from "@/lib/models/affiliate-conversion";
import { AffiliateClick } from "@/lib/models/affiliate-click";

export type AffiliateStats = {
  activeAffiliates: number;
  clicks: number;
  conversions: number;
  unpaid: number;
  pending: number;
  paid: number;
};

/** Shared by `GET /api/admin/affiliates/stats` and the MCP `get_affiliate_stats` tool. */
export async function getAffiliateStats(): Promise<AffiliateStats> {
  await connectDb();
  const [affiliates, convs, clicks] = await Promise.all([
    Affiliate.countDocuments({ status: "active" }),
    AffiliateConversion.aggregate<{
      _id: { currency: string; status: string };
      amount: number;
      count: number;
    }>([
      {
        $group: {
          _id: { currency: "$currency", status: "$status" },
          amount: { $sum: "$commissionAmount" },
          count: { $sum: 1 },
        },
      },
    ]),
    AffiliateClick.countDocuments(),
  ]);

  let conversions = 0;
  let unpaid = 0;
  let pending = 0;
  let paid = 0;
  for (const c of convs) {
    conversions += c.count;
    if (c._id.status === "pending") pending += c.amount;
    else if (c._id.status === "approved") unpaid += c.amount;
    else if (c._id.status === "paid") paid += c.amount;
  }

  return { activeAffiliates: affiliates, clicks, conversions, unpaid, pending, paid };
}
