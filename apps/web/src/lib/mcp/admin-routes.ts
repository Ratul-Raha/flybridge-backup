import "server-only";

/**
 * Route modules the admin bridge can invoke.
 *
 * The importers are written out one by one on purpose: a computed
 * `import(\`@/app/api/${path}\`)` is not statically analysable, so the bundler
 * would drop these modules from the server build. Keep this map in sync with
 * `ADMIN_ROUTE_TOOLS` in `lib/mcp/tools/admin.ts`.
 */

export type RouteModule = Record<string, unknown>;

export const ROUTE_MODULES: Record<string, () => Promise<RouteModule>> = {
  // --- admin -------------------------------------------------------------
  "admin/affiliates": () => import("@/app/api/admin/affiliates/route"),
  "admin/affiliates/[id]": () => import("@/app/api/admin/affiliates/[id]/route"),
  "admin/affiliates/[id]/payouts": () =>
    import("@/app/api/admin/affiliates/[id]/payouts/route"),
  "admin/affiliates/performance": () => import("@/app/api/admin/affiliates/performance/route"),
  "admin/affiliates/stats": () => import("@/app/api/admin/affiliates/stats/route"),
  "admin/ai-settings": () => import("@/app/api/admin/ai-settings/route"),
  "admin/analytics/summary": () => import("@/app/api/admin/analytics/summary/route"),
  "admin/analytics/traffic": () => import("@/app/api/admin/analytics/traffic/route"),
  "admin/automations": () => import("@/app/api/admin/automations/route"),
  "admin/automations/[id]": () => import("@/app/api/admin/automations/[id]/route"),
  "admin/automations/[id]/runs": () => import("@/app/api/admin/automations/[id]/runs/route"),
  "admin/bot-config": () => import("@/app/api/admin/bot-config/route"),
  "admin/bot-config/audit": () => import("@/app/api/admin/bot-config/audit/route"),
  "admin/bot-config/capabilities": () =>
    import("@/app/api/admin/bot-config/capabilities/route"),
  "admin/bot-config/channels/test": () =>
    import("@/app/api/admin/bot-config/channels/test/route"),
  "admin/bot-config/conversations": () =>
    import("@/app/api/admin/bot-config/conversations/route"),
  "admin/bot-config/conversations/[id]": () =>
    import("@/app/api/admin/bot-config/conversations/[id]/route"),
  "admin/bot-config/rules": () => import("@/app/api/admin/bot-config/rules/route"),
  "admin/bot-config/rules/[id]": () => import("@/app/api/admin/bot-config/rules/[id]/route"),
  "admin/bot-config/tools": () => import("@/app/api/admin/bot-config/tools/route"),
  "admin/discounts": () => import("@/app/api/admin/discounts/route"),
  "admin/discounts/[id]": () => import("@/app/api/admin/discounts/[id]/route"),
  "admin/email/send": () => import("@/app/api/admin/email/send/route"),
  "admin/email-clicks": () => import("@/app/api/admin/email-clicks/route"),
  "admin/email-sends": () => import("@/app/api/admin/email-sends/route"),
  "admin/email-templates/[id]": () => import("@/app/api/admin/email-templates/[id]/route"),
  "admin/email-templates/custom": () =>
    import("@/app/api/admin/email-templates/custom/route"),
  "admin/email-templates/custom/[id]": () =>
    import("@/app/api/admin/email-templates/custom/[id]/route"),
  "admin/events": () => import("@/app/api/admin/events/route"),
  "admin/events/log": () => import("@/app/api/admin/events/log/route"),
  "admin/integrations/google-forms": () =>
    import("@/app/api/admin/integrations/google-forms/route"),
  "admin/integrations/google-forms/[id]": () =>
    import("@/app/api/admin/integrations/google-forms/[id]/route"),
  "admin/lead-fields": () => import("@/app/api/admin/lead-fields/route"),
  "admin/lead-fields/[id]": () => import("@/app/api/admin/lead-fields/[id]/route"),
  "admin/lead-lists": () => import("@/app/api/admin/lead-lists/route"),
  "admin/lead-lists/[id]": () => import("@/app/api/admin/lead-lists/[id]/route"),
  "admin/leads": () => import("@/app/api/admin/leads/route"),
  "admin/leads/[id]": () => import("@/app/api/admin/leads/[id]/route"),
  "admin/leads/bulk": () => import("@/app/api/admin/leads/bulk/route"),
  "admin/leads/import": () => import("@/app/api/admin/leads/import/route"),
  "admin/orders-stats": () => import("@/app/api/admin/orders-stats/route"),
  "admin/overview": () => import("@/app/api/admin/overview/route"),
  "admin/payment-settings": () => import("@/app/api/admin/payment-settings/route"),
  "admin/readiness": () => import("@/app/api/admin/readiness/route"),
  "admin/reports/[report]": () => import("@/app/api/admin/reports/[report]/route"),
  "admin/resource-clicks": () => import("@/app/api/admin/resource-clicks/route"),
  "admin/usage": () => import("@/app/api/admin/usage/route"),
  "admin/usage/insights": () => import("@/app/api/admin/usage/insights/route"),
  "admin/users": () => import("@/app/api/admin/users/route"),
  "admin/users/[id]": () => import("@/app/api/admin/users/[id]/route"),
  "admin/users/[id]/enrollments/[courseId]": () =>
    import("@/app/api/admin/users/[id]/enrollments/[courseId]/route"),
  "admin/users/bulk": () => import("@/app/api/admin/users/bulk/route"),
  "admin/users/email": () => import("@/app/api/admin/users/email/route"),

  // --- top-level routes admins operate -----------------------------------
  courses: () => import("@/app/api/courses/route"),
  "courses/[id]": () => import("@/app/api/courses/[id]/route"),
  "courses/[id]/enrollments": () => import("@/app/api/courses/[id]/enrollments/route"),
  "courses/[id]/members/[userId]/progress": () =>
    import("@/app/api/courses/[id]/members/[userId]/progress/route"),
  "courses/[id]/members/[userId]/certificate": () =>
    import("@/app/api/courses/[id]/members/[userId]/certificate/route"),
  "courses/[id]/practice-sets": () => import("@/app/api/courses/[id]/practice-sets/route"),
  "courses/[id]/practice-sets/[setId]": () =>
    import("@/app/api/courses/[id]/practice-sets/[setId]/route"),
  resources: () => import("@/app/api/resources/route"),
  "resources/[id]": () => import("@/app/api/resources/[id]/route"),
  "resources/[id]/comments": () => import("@/app/api/resources/[id]/comments/route"),
  "resources/bulk": () => import("@/app/api/resources/bulk/route"),
  seminars: () => import("@/app/api/seminars/route"),
  "seminars/[id]": () => import("@/app/api/seminars/[id]/route"),
  "seminars/[id]/registrations": () => import("@/app/api/seminars/[id]/registrations/route"),
  "seminars/[id]/registrations/[registrationId]": () =>
    import("@/app/api/seminars/[id]/registrations/[registrationId]/route"),
  scholarships: () => import("@/app/api/scholarships/route"),
  "scholarships/[id]": () => import("@/app/api/scholarships/[id]/route"),
  "scholarships/parse": () => import("@/app/api/scholarships/parse/route"),
  blogs: () => import("@/app/api/blogs/route"),
  "blogs/[id]": () => import("@/app/api/blogs/[id]/route"),
  "blogs/generate": () => import("@/app/api/blogs/generate/route"),
  orders: () => import("@/app/api/orders/route"),
  "orders/[id]": () => import("@/app/api/orders/[id]/route"),
  "orders/[id]/grant-access": () => import("@/app/api/orders/[id]/grant-access/route"),
  "orders/[id]/retry-meta": () => import("@/app/api/orders/[id]/retry-meta/route"),
  "orders/bulk": () => import("@/app/api/orders/bulk/route"),
  "orders/pending": () => import("@/app/api/orders/pending/route"),
  refunds: () => import("@/app/api/refunds/route"),
  "refunds/[id]": () => import("@/app/api/refunds/[id]/route"),
  "success-stories": () => import("@/app/api/success-stories/route"),
  "success-stories/[id]": () => import("@/app/api/success-stories/[id]/route"),
  "mock-tests": () => import("@/app/api/mock-tests/route"),
  "mock-tests/[id]": () => import("@/app/api/mock-tests/[id]/route"),
  "mock-tests/bundles": () => import("@/app/api/mock-tests/bundles/route"),
  "mock-tests/bundles/[id]": () => import("@/app/api/mock-tests/bundles/[id]/route"),
  "practice-sets": () => import("@/app/api/practice-sets/route"),
  "practice-sets/[id]": () => import("@/app/api/practice-sets/[id]/route"),
};
