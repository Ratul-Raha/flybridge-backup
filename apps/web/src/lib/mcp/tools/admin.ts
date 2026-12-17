import "server-only";

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { ROUTE_MODULES } from "@/lib/mcp/admin-routes";
import { callAdminRoute } from "@/lib/mcp/admin-bridge";
import type { McpAuth } from "@/lib/mcp/auth";
import { McpToolError, defineTool } from "@/lib/mcp/tool";

/**
 * The admin API surface, exposed to Claude as tools.
 *
 * Each entry maps one HTTP method on one existing route to one MCP tool. The
 * tool does not re-implement anything: it calls the route handler through
 * `callAdminRoute`, so the admin UI and Claude share one code path.
 *
 * Naming is mechanical so it is predictable: `api_<method>_<path>`, with
 * `[param]` segments rendered as `by_<param>` — e.g. PATCH on
 * `/api/admin/affiliates/[id]` is `api_patch_admin_affiliates_by_id`.
 *
 * Every non-GET tool needs the write key. Deletes and the money/user-impacting
 * actions additionally require `confirm: true`.
 */

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

type Entry = {
  method: Method;
  path: string;
  title: string;
  description: string;
  /** JSON body fields the route reads, for the model's benefit. */
  body?: string;
  /** Query-string parameters the route reads. */
  query?: string;
  /** Requires `confirm: true`; also sets the destructive hint. */
  destructive?: boolean;
};

const ENTRIES: Entry[] = [
  // ---------------------------------------------------------------- affiliates
  {
    method: "GET",
    path: "admin/affiliates",
    title: "List affiliates",
    description: "Every affiliate with its status, commission rate and payout details.",
  },
  {
    method: "POST",
    path: "admin/affiliates",
    title: "Create affiliate",
    description: "Create an affiliate record.",
    body: "userId, name, email, phone, code, commissionPercent, currency, payoutMethod, payoutDetails, notes",
  },
  {
    method: "GET",
    path: "admin/affiliates/[id]",
    title: "Get affiliate",
    description: "One affiliate with its conversions and payout history.",
  },
  {
    method: "PATCH",
    path: "admin/affiliates/[id]",
    title: "Update affiliate",
    description: "Update an affiliate's details, status or commission.",
    body: "name, email, phone, code, status, commissionPercent, currency, payoutMethod, payoutDetails, notes",
  },
  {
    method: "DELETE",
    path: "admin/affiliates/[id]",
    title: "Delete affiliate",
    description: "Permanently delete an affiliate.",
    destructive: true,
  },
  {
    method: "GET",
    path: "admin/affiliates/[id]/payouts",
    title: "List affiliate payouts",
    description: "Payouts recorded for one affiliate.",
  },
  {
    method: "POST",
    path: "admin/affiliates/[id]/payouts",
    title: "Create affiliate payout",
    description: "Record a payout for one affiliate, marking the given conversions paid.",
    body: "conversionIds (array), method, reference, notes",
    destructive: true,
  },
  {
    method: "GET",
    path: "admin/affiliates/performance",
    title: "Affiliate performance",
    description: "Affiliate performance ranking: clicks, conversions, commission.",
  },
  {
    method: "GET",
    path: "admin/affiliates/stats",
    title: "Affiliate stats",
    description: "Affiliate programme totals by commission status.",
  },

  // ------------------------------------------------------------- ai / bot
  {
    method: "GET",
    path: "admin/ai-settings",
    title: "Get AI settings",
    description: "The configured AI provider and model settings.",
  },
  {
    method: "PUT",
    path: "admin/ai-settings",
    title: "Update AI settings",
    description: "Change the AI provider/settings used by the in-app assistant.",
    body: "provider, and the provider-specific settings the route accepts",
    destructive: true,
  },
  {
    method: "DELETE",
    path: "admin/ai-settings",
    title: "Reset AI settings",
    description: "Clear the saved AI settings.",
    destructive: true,
  },
  {
    method: "GET",
    path: "admin/bot-config",
    title: "Get bot config",
    description: "Ops-bot configuration, including channel settings.",
  },
  {
    method: "PUT",
    path: "admin/bot-config",
    title: "Update bot config",
    description: "Update ops-bot configuration.",
    body: "channels",
    destructive: true,
  },
  {
    method: "GET",
    path: "admin/bot-config/audit",
    title: "Bot audit log",
    description: "Recent ops-bot tool calls and their outcomes.",
    query: "limit",
  },
  {
    method: "GET",
    path: "admin/bot-config/capabilities",
    title: "Bot capabilities",
    description: "What the ops bot is currently allowed to do.",
  },
  {
    method: "POST",
    path: "admin/bot-config/channels/test",
    title: "Test bot channel",
    description: "Send a test message through the configured bot channel (e.g. Telegram).",
    destructive: true,
  },
  {
    method: "GET",
    path: "admin/bot-config/conversations",
    title: "List bot conversations",
    description: "Recent ops-bot conversations.",
    query: "limit",
  },
  {
    method: "GET",
    path: "admin/bot-config/conversations/[id]",
    title: "Get bot conversation",
    description: "One ops-bot conversation with its messages.",
  },
  {
    method: "GET",
    path: "admin/bot-config/rules",
    title: "List bot rules",
    description: "The ops bot's knowledge rules.",
  },
  {
    method: "POST",
    path: "admin/bot-config/rules",
    title: "Create bot rule",
    description: "Add a rule to the ops bot's knowledge base.",
    body: "title, content, category, priority",
  },
  {
    method: "PUT",
    path: "admin/bot-config/rules/[id]",
    title: "Update bot rule",
    description: "Replace one ops-bot rule.",
    body: "title, content, category, priority",
  },
  {
    method: "DELETE",
    path: "admin/bot-config/rules/[id]",
    title: "Delete bot rule",
    description: "Delete one ops-bot rule.",
    destructive: true,
  },
  {
    method: "GET",
    path: "admin/bot-config/tools",
    title: "List bot tools",
    description: "The ops bot's tool catalog with per-tool enablement.",
  },
  {
    method: "PUT",
    path: "admin/bot-config/tools",
    title: "Update bot tools",
    description: "Enable/disable ops-bot tools.",
    body: "updates",
    destructive: true,
  },

  // ------------------------------------------------------------- analytics
  {
    method: "GET",
    path: "admin/analytics/summary",
    title: "Analytics summary",
    description: "Business analytics summary for a period.",
    query: "period (7d, 30d, month, last-month), currency",
  },
  {
    method: "GET",
    path: "admin/analytics/traffic",
    title: "Live traffic",
    description: "Recent site traffic / active visitors.",
    query: "minutes",
  },
  {
    method: "GET",
    path: "admin/reports/[report]",
    title: "Run admin report",
    description:
      "One admin report by name: overview, growth, top-courses, recent-signups, recent-orders, platform-activity.",
    query: "days",
  },
  {
    method: "GET",
    path: "admin/overview",
    title: "Admin overview",
    description: "Top-level admin overview numbers.",
    query: "currency",
  },
  {
    method: "GET",
    path: "admin/orders-stats",
    title: "Order stats",
    description: "Order and revenue statistics.",
    query: "currency",
  },
  {
    method: "GET",
    path: "admin/usage",
    title: "Usage metrics",
    description: "Platform usage metrics for a period.",
    query: "currency, period",
  },
  {
    method: "POST",
    path: "admin/usage/insights",
    title: "Generate usage insights",
    description: "Generate AI-written insights from the usage metrics (costs model tokens).",
    query: "currency, period",
    destructive: true,
  },
  {
    method: "GET",
    path: "admin/readiness",
    title: "Readiness runs",
    description: "IELTS readiness runs, searchable and sortable.",
    query: "q, country, minScore, sort, page, perPage",
  },
  {
    method: "GET",
    path: "admin/resource-clicks",
    title: "Resource clicks",
    description: "Download/click analytics for resources.",
  },
  {
    method: "GET",
    path: "admin/email-clicks",
    title: "Email clicks",
    description: "Email click analytics for a period.",
    query: "period, from, to",
  },
  {
    method: "GET",
    path: "admin/email-sends",
    title: "Email sends",
    description: "Email send analytics for a period.",
    query: "period, from, to",
  },

  // ------------------------------------------------------------ automations
  {
    method: "GET",
    path: "admin/automations",
    title: "List automations",
    description: "Every automation workflow with its status.",
  },
  {
    method: "POST",
    path: "admin/automations",
    title: "Create automation",
    description: "Create an automation workflow (nodes + edges).",
    body: "name, description, active, nodes, edges",
  },
  {
    method: "GET",
    path: "admin/automations/[id]",
    title: "Get automation",
    description: "One automation workflow in full.",
  },
  {
    method: "PATCH",
    path: "admin/automations/[id]",
    title: "Update automation",
    description: "Update an automation workflow, including toggling `active`.",
    body: "name, description, active, nodes, edges",
    destructive: true,
  },
  {
    method: "DELETE",
    path: "admin/automations/[id]",
    title: "Delete automation",
    description: "Delete an automation workflow.",
    destructive: true,
  },
  {
    method: "GET",
    path: "admin/automations/[id]/runs",
    title: "Automation runs",
    description: "Recent runs of one automation.",
    query: "limit",
  },

  // -------------------------------------------------------------- discounts
  {
    method: "GET",
    path: "admin/discounts",
    title: "List discounts",
    description: "Every discount/coupon with its rules and usage.",
  },
  {
    method: "POST",
    path: "admin/discounts",
    title: "Create discount",
    description: "Create a discount/coupon.",
    body: "the discount fields the route accepts (code, type, value, scope, dates, limits)",
  },
  {
    method: "PATCH",
    path: "admin/discounts/[id]",
    title: "Update discount",
    description: "Update a discount/coupon.",
    body: "the discount fields the route accepts",
  },
  {
    method: "DELETE",
    path: "admin/discounts/[id]",
    title: "Delete discount",
    description: "Delete a discount/coupon.",
    destructive: true,
  },

  // ------------------------------------------------------------------ email
  {
    method: "POST",
    path: "admin/email/send",
    title: "Send email campaign (raw API)",
    description:
      "The admin campaign sender. Prefer the send_email* tools, which add caps and a confirmation step.",
    body: "subject, html, templateId, campaign, audience ({ type: all|role|emails, roles, emails })",
    destructive: true,
  },
  {
    method: "POST",
    path: "admin/users/email",
    title: "Email users (raw API)",
    description:
      "Email specific users by id. Prefer send_email_to_users, which adds caps and a confirmation step.",
    body: "userIds, subject, html",
    destructive: true,
  },
  {
    method: "GET",
    path: "admin/email-templates/[id]",
    title: "Get built-in email template",
    description: "Subject + body of a built-in template, with any saved override.",
  },
  {
    method: "PUT",
    path: "admin/email-templates/[id]",
    title: "Override built-in email template",
    description: "Save an override for a built-in email template.",
    body: "subject, body",
  },
  {
    method: "DELETE",
    path: "admin/email-templates/[id]",
    title: "Reset built-in email template",
    description: "Drop the override for a built-in email template.",
    destructive: true,
  },
  {
    method: "GET",
    path: "admin/email-templates/custom",
    title: "List custom email templates",
    description: "Admin-created email templates.",
  },
  {
    method: "POST",
    path: "admin/email-templates/custom",
    title: "Create custom email template",
    description: "Create an admin email template.",
    body: "name, description, subject, body",
  },
  {
    method: "PUT",
    path: "admin/email-templates/custom/[id]",
    title: "Update custom email template",
    description: "Update an admin email template.",
    body: "name, description, subject, body",
  },
  {
    method: "DELETE",
    path: "admin/email-templates/custom/[id]",
    title: "Delete custom email template",
    description: "Delete an admin email template.",
    destructive: true,
  },

  // ----------------------------------------------------------------- events
  {
    method: "GET",
    path: "admin/events",
    title: "List event types",
    description: "The event types the platform can emit.",
  },
  {
    method: "POST",
    path: "admin/events",
    title: "Emit event",
    description: "Emit a platform event, which can trigger automations.",
    body: "event, payload",
    destructive: true,
  },
  {
    method: "GET",
    path: "admin/events/log",
    title: "Event log",
    description: "Recent emitted events.",
    query: "limit",
  },

  // ----------------------------------------------------------- integrations
  {
    method: "GET",
    path: "admin/integrations/google-forms",
    title: "List Google Form integrations",
    description: "Configured Google Forms → lead-list integrations.",
  },
  {
    method: "POST",
    path: "admin/integrations/google-forms",
    title: "Create Google Form integration",
    description: "Connect a Google Form to a lead list.",
    body: "name, formId",
  },
  {
    method: "PATCH",
    path: "admin/integrations/google-forms/[id]",
    title: "Update Google Form integration",
    description: "Update a Google Form integration.",
    body: "name, formId, enabled, emailField, fieldMap",
  },
  {
    method: "DELETE",
    path: "admin/integrations/google-forms/[id]",
    title: "Delete Google Form integration",
    description: "Delete a Google Form integration.",
    destructive: true,
  },

  // ------------------------------------------------------------------ leads
  {
    method: "GET",
    path: "admin/leads",
    title: "List leads (raw API)",
    description: "CRM leads with filters. Prefer search_leads, which is purpose-built.",
    query: "q, status, source, priority, owner, listId, followup, page, perPage, sort",
  },
  {
    method: "POST",
    path: "admin/leads",
    title: "Create lead",
    description: "Create a CRM lead.",
    body: "name, email, phone, status, source, priority, owner, listId, userId, interest, customFields",
  },
  {
    method: "GET",
    path: "admin/leads/[id]",
    title: "Get lead (raw API)",
    description: "One CRM lead. Prefer get_lead for the full timeline.",
  },
  {
    method: "PATCH",
    path: "admin/leads/[id]",
    title: "Update lead (raw API)",
    description: "Update a CRM lead. Prefer update_lead.",
    body: "any lead field, plus note",
  },
  {
    method: "DELETE",
    path: "admin/leads/[id]",
    title: "Delete lead",
    description: "Delete a CRM lead.",
    destructive: true,
  },
  {
    method: "POST",
    path: "admin/leads/bulk",
    title: "Bulk lead action",
    description: "Apply an action to many leads at once.",
    body: "ids, action, value",
    destructive: true,
  },
  {
    method: "POST",
    path: "admin/leads/import",
    title: "Import leads from CSV",
    description: "Import leads from CSV text into a lead list.",
    body: "csv, listId",
    destructive: true,
  },
  {
    method: "GET",
    path: "admin/lead-lists",
    title: "List lead lists",
    description: "Every lead list with its form settings.",
  },
  {
    method: "POST",
    path: "admin/lead-lists",
    title: "Create lead list",
    description: "Create a lead list.",
    body: "name, description",
  },
  {
    method: "PATCH",
    path: "admin/lead-lists/[id]",
    title: "Update lead list",
    description: "Update a lead list, including its public form settings.",
    body: "name, description, isDefault, formEnabled",
  },
  {
    method: "DELETE",
    path: "admin/lead-lists/[id]",
    title: "Delete lead list",
    description: "Delete a lead list.",
    destructive: true,
  },
  {
    method: "GET",
    path: "admin/lead-fields",
    title: "List lead fields",
    description: "Admin-defined custom lead fields.",
    query: "listId",
  },
  {
    method: "POST",
    path: "admin/lead-fields",
    title: "Create lead field",
    description: "Create a custom lead field.",
    body: "name, label, type, options, placeholder, isRequired, listId",
  },
  {
    method: "PATCH",
    path: "admin/lead-fields/[id]",
    title: "Update lead field",
    description: "Update a custom lead field.",
    body: "label, type, options, placeholder, isRequired, isActive",
  },
  {
    method: "DELETE",
    path: "admin/lead-fields/[id]",
    title: "Delete lead field",
    description: "Delete a custom lead field.",
    destructive: true,
  },

  // ------------------------------------------------------------------ users
  {
    method: "GET",
    path: "admin/users",
    title: "List users",
    description: "Users with search, sort and pagination.",
    query: "q, sort, page, perPage, idsOnly",
  },
  {
    method: "GET",
    path: "admin/users/[id]",
    title: "Get user",
    description: "One user with their enrollments, orders and activity.",
  },
  {
    method: "PATCH",
    path: "admin/users/[id]",
    title: "Update user",
    description: "Change a user's account type or subscription.",
    body: "accountType (admin|moderator|user), subscription (free|paid)",
    destructive: true,
  },
  {
    method: "DELETE",
    path: "admin/users/[id]",
    title: "Delete user",
    description: "Permanently delete a user account.",
    destructive: true,
  },
  {
    method: "POST",
    path: "admin/users/bulk",
    title: "Bulk user action",
    description: "Apply an action to many users at once.",
    body: "userIds, action, value",
    destructive: true,
  },
  {
    method: "DELETE",
    path: "admin/users/[id]/enrollments/[courseId]",
    title: "Remove user enrollment",
    description: "Remove a user's enrollment in a course.",
    destructive: true,
  },

  // --------------------------------------------------------------- payments
  {
    method: "GET",
    path: "admin/payment-settings",
    title: "Get payment settings",
    description: "Payment gateway settings (EPS/Stripe modes).",
  },
  {
    method: "PUT",
    path: "admin/payment-settings",
    title: "Update payment settings",
    description: "Change payment gateway settings — affects live checkout.",
    body: "epsMode, stripeMode",
    destructive: true,
  },
  {
    method: "GET",
    path: "orders",
    title: "List orders",
    description: "Orders with their items and statuses.",
  },
  {
    method: "POST",
    path: "orders",
    title: "Create order",
    description: "Create an order (e.g. a manual/admin order).",
    body: "name, email, phone, itemType, itemId, currency, code",
    destructive: true,
  },
  {
    method: "PATCH",
    path: "orders/[id]",
    title: "Update order",
    description: "Change an order's status or gateway.",
    body: "status, gateway",
    destructive: true,
  },
  {
    method: "DELETE",
    path: "orders/[id]",
    title: "Delete order",
    description: "Delete an order.",
    destructive: true,
  },
  {
    method: "POST",
    path: "orders/bulk",
    title: "Bulk order action",
    description: "Apply an action to many orders at once.",
    body: "orderIds, action, value",
    destructive: true,
  },
  {
    method: "GET",
    path: "orders/pending",
    title: "Pending orders",
    description: "Orders still awaiting payment.",
  },
  {
    method: "POST",
    path: "orders/[id]/grant-access",
    title: "Grant order access",
    description: "Manually grant access for a paid order.",
    destructive: true,
  },
  {
    method: "POST",
    path: "orders/[id]/retry-meta",
    title: "Retry order Meta CAPI event",
    description: "Retry the Meta conversion event for an order.",
    destructive: true,
  },
  {
    method: "GET",
    path: "refunds",
    title: "List refunds",
    description: "Refund requests.",
    query: "scope",
  },
  {
    method: "POST",
    path: "refunds",
    title: "Create refund request",
    description: "Open a refund request for an order.",
    body: "orderId, reason, reasonCode",
    destructive: true,
  },
  {
    method: "PATCH",
    path: "refunds/[id]",
    title: "Act on refund",
    description: "Approve/reject a refund request. Moves money — confirm with the human first.",
    body: "action, note",
    destructive: true,
  },

  // ---------------------------------------------------------------- courses
  {
    method: "GET",
    path: "courses",
    title: "List courses (raw API)",
    description: "Courses; pass all=1 to include unpublished. Prefer list_all_courses.",
    query: "all, slug",
  },
  {
    method: "POST",
    path: "courses",
    title: "Create course (raw API)",
    description: "Create a course. Prefer create_course, which is purpose-built.",
    body: "the course fields the route accepts (title, slug, category, price, modules, …)",
  },
  {
    method: "PATCH",
    path: "courses/[id]",
    title: "Update course (raw API)",
    description: "Update a course. Prefer update_course.",
    body: "the course fields the route accepts",
  },
  {
    method: "DELETE",
    path: "courses/[id]",
    title: "Delete course",
    description: "Delete a course.",
    destructive: true,
  },
  {
    method: "GET",
    path: "courses/[id]/enrollments",
    title: "Course enrollments",
    description: "Everyone enrolled in a course.",
  },
  {
    method: "DELETE",
    path: "courses/[id]/enrollments",
    title: "Remove course enrollments",
    description: "Remove enrollments from a course.",
    body: "userIds",
    destructive: true,
  },
  {
    method: "GET",
    path: "courses/[id]/members/[userId]/progress",
    title: "Member course progress",
    description: "One member's progress through a course.",
  },
  {
    method: "GET",
    path: "courses/[id]/members/[userId]/certificate",
    title: "Member certificate",
    description: "One member's certificate status for a course.",
  },
  {
    method: "POST",
    path: "courses/[id]/members/[userId]/certificate",
    title: "Issue member certificate",
    description: "Issue a certificate to a course member.",
    destructive: true,
  },
  {
    method: "GET",
    path: "courses/[id]/practice-sets",
    title: "Course practice sets",
    description: "Practice sets attached to a course.",
    query: "moduleIndex, lessonIndex, skill",
  },
  {
    method: "GET",
    path: "courses/[id]/practice-sets/[setId]",
    title: "Get practice set",
    description: "One practice set in full.",
  },

  // -------------------------------------------------------------- resources
  {
    method: "GET",
    path: "resources",
    title: "List resources (raw API)",
    description: "Resources; pass all=1 for unpublished. Prefer list_resources.",
    query: "all, mine, days",
  },
  {
    method: "POST",
    path: "resources",
    title: "Create resource (raw API)",
    description: "Create a resource. Prefer create_resource.",
    body: "title, description, category, access, price, prices, published, fileUrl, fileName, fileType, fileSize, publicId, thumbnail, thumbnailPublicId, youtubeUrl, releaseDate, featured",
  },
  {
    method: "GET",
    path: "resources/[id]",
    title: "Get resource (raw API)",
    description: "One resource. Prefer get_resource.",
  },
  {
    method: "PATCH",
    path: "resources/[id]",
    title: "Update resource (raw API)",
    description: "Update a resource. Prefer update_resource.",
    body: "the resource fields the route accepts",
  },
  {
    method: "DELETE",
    path: "resources/[id]",
    title: "Delete resource",
    description: "Delete a resource.",
    destructive: true,
  },
  {
    method: "POST",
    path: "resources/bulk",
    title: "Bulk resource action",
    description: "Apply an action to many resources at once.",
    body: "resourceIds, action",
    destructive: true,
  },
  {
    method: "GET",
    path: "resources/[id]/comments",
    title: "Resource comments",
    description: "Comments on a resource.",
    query: "page, limit",
  },

  // --------------------------------------------------------------- seminars
  {
    method: "GET",
    path: "seminars",
    title: "List seminars (raw API)",
    description: "Seminars; pass all=1 to include unpublished.",
    query: "all",
  },
  {
    method: "POST",
    path: "seminars",
    title: "Create seminar",
    description: "Create a seminar.",
    body: "title, description, dateTime, duration, type, url, price, prices, image, imagePublicId",
  },
  {
    method: "PATCH",
    path: "seminars/[id]",
    title: "Update seminar",
    description: "Update a seminar.",
    body: "the seminar fields the route accepts",
  },
  {
    method: "DELETE",
    path: "seminars/[id]",
    title: "Delete seminar",
    description: "Delete a seminar.",
    destructive: true,
  },
  {
    method: "GET",
    path: "seminars/[id]/registrations",
    title: "Seminar registrations",
    description: "Everyone registered for a seminar.",
  },
  {
    method: "DELETE",
    path: "seminars/[id]/registrations/[registrationId]",
    title: "Delete seminar registration",
    description: "Remove a seminar registration.",
    destructive: true,
  },

  // ----------------------------------------------------------- scholarships
  {
    method: "GET",
    path: "scholarships",
    title: "List scholarships (raw API)",
    description: "Scholarships; pass all=1 to include inactive.",
    query: "all, limit",
  },
  {
    method: "POST",
    path: "scholarships",
    title: "Create scholarship",
    description: "Create a scholarship.",
    body: "title, institution, country, countryCode, level, amount, deadline, applyUrl, eligibility, description, active, imageUrl, imagePublicId, rawText",
  },
  {
    method: "PATCH",
    path: "scholarships/[id]",
    title: "Update scholarship",
    description: "Update a scholarship.",
    body: "the scholarship fields the route accepts",
  },
  {
    method: "DELETE",
    path: "scholarships/[id]",
    title: "Delete scholarship",
    description: "Delete a scholarship.",
    destructive: true,
  },
  {
    method: "POST",
    path: "scholarships/parse",
    title: "Parse scholarship text",
    description: "Parse raw scholarship text into structured fields.",
    body: "rawText, institution",
  },

  // ------------------------------------------------------------------ blogs
  {
    method: "GET",
    path: "blogs",
    title: "List blogs",
    description: "Blog posts; pass all=1 to include unpublished.",
    query: "all, slug",
  },
  {
    method: "POST",
    path: "blogs",
    title: "Create blog post",
    description: "Create a blog post.",
    body: "title, slug, excerpt, content, cover, coverPublicId, category, author, featured, published",
  },
  {
    method: "GET",
    path: "blogs/[id]",
    title: "Get blog post",
    description: "One blog post.",
  },
  {
    method: "PATCH",
    path: "blogs/[id]",
    title: "Update blog post",
    description: "Update a blog post.",
    body: "the blog fields the route accepts",
  },
  {
    method: "DELETE",
    path: "blogs/[id]",
    title: "Delete blog post",
    description: "Delete a blog post.",
    destructive: true,
  },
  {
    method: "POST",
    path: "blogs/generate",
    title: "Generate blog draft",
    description: "Generate a blog draft with AI (costs model tokens).",
    body: "title, subject",
    destructive: true,
  },

  // -------------------------------------------------------- success stories
  {
    method: "GET",
    path: "success-stories",
    title: "List success stories",
    description: "Success stories; pass all=1 to include inactive.",
    query: "all",
  },
  {
    method: "POST",
    path: "success-stories",
    title: "Create success story",
    description: "Create a success story.",
    body: "name, story, universityName, visaType, origin, originCode, destination, destinationCode, cityName, imageUrl, imagePublicId, active",
  },
  {
    method: "PATCH",
    path: "success-stories/[id]",
    title: "Update success story",
    description: "Update a success story.",
    body: "the success-story fields the route accepts",
  },
  {
    method: "DELETE",
    path: "success-stories/[id]",
    title: "Delete success story",
    description: "Delete a success story.",
    destructive: true,
  },

  // ------------------------------------------------------------ mock tests
  {
    method: "GET",
    path: "mock-tests",
    title: "List mock tests",
    description: "Mock tests; pass all=1 to include unpublished.",
    query: "all, skill",
  },
  {
    method: "POST",
    path: "mock-tests",
    title: "Create mock test",
    description: "Create a mock test.",
    body: "title, skill, course, content, answerKey, durationMinutes, status, order, bundleId",
  },
  {
    method: "GET",
    path: "mock-tests/[id]",
    title: "Get mock test",
    description: "One mock test with its content and answer key.",
  },
  {
    method: "PATCH",
    path: "mock-tests/[id]",
    title: "Update mock test",
    description: "Update a mock test.",
    body: "the mock-test fields the route accepts",
  },
  {
    method: "DELETE",
    path: "mock-tests/[id]",
    title: "Delete mock test",
    description: "Delete a mock test.",
    destructive: true,
  },
  {
    method: "GET",
    path: "mock-tests/bundles",
    title: "List mock test bundles",
    description: "Mock test bundles; pass all=1 to include unpublished.",
    query: "all",
  },
  {
    method: "POST",
    path: "mock-tests/bundles",
    title: "Create mock test bundle",
    description: "Create a mock test bundle.",
    body: "title, slug, description, price, prices, currency, badge, featured, published, image",
  },
  {
    method: "GET",
    path: "mock-tests/bundles/[id]",
    title: "Get mock test bundle",
    description: "One mock test bundle.",
  },
  {
    method: "PATCH",
    path: "mock-tests/bundles/[id]",
    title: "Update mock test bundle",
    description: "Update a mock test bundle.",
    body: "the bundle fields the route accepts",
  },
  {
    method: "DELETE",
    path: "mock-tests/bundles/[id]",
    title: "Delete mock test bundle",
    description: "Delete a mock test bundle.",
    destructive: true,
  },

  // --------------------------------------------------------- practice sets
  {
    method: "GET",
    path: "practice-sets",
    title: "List practice sets",
    description: "Practice sets, filterable by course/lesson/skill.",
    query: "course, moduleIndex, lessonIndex, skill",
  },
  {
    method: "POST",
    path: "practice-sets",
    title: "Create practice set",
    description: "Create a practice set from JSON content.",
    body: "title, courseId, moduleIndex, lessonIndex, skill, fileName, s (content)",
  },
  {
    method: "GET",
    path: "practice-sets/[id]",
    title: "Get practice set (admin)",
    description: "One practice set with its content.",
  },
  {
    method: "PATCH",
    path: "practice-sets/[id]",
    title: "Update practice set",
    description: "Update a practice set.",
    body: "title, status, fileName, s (content)",
  },
  {
    method: "DELETE",
    path: "practice-sets/[id]",
    title: "Delete practice set",
    description: "Delete a practice set.",
    destructive: true,
  },
];

function snake(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/-/g, "_")
    .toLowerCase();
}

/** `api_patch_admin_affiliates_by_id` */
export function toolNameFor(method: Method, path: string): string {
  const slug = path
    .split("/")
    .map((segment) =>
      segment.startsWith("[") ? `by_${snake(segment.slice(1, -1))}` : snake(segment),
    )
    .join("_");
  return `api_${method.toLowerCase()}_${slug}`;
}

function pathParams(path: string): string[] {
  return [...path.matchAll(/\[(\w+)\]/g)].map((match) => match[1]);
}

export function registerAdminApiTools(server: McpServer, auth: McpAuth): void {
  for (const entry of ENTRIES) {
    if (!ROUTE_MODULES[entry.path]) {
      throw new Error(`MCP admin bridge: no route module registered for "${entry.path}"`);
    }
    const name = toolNameFor(entry.method, entry.path);
    const params = pathParams(entry.path);
    const readOnly = entry.method === "GET";

    defineTool(
      server,
      auth,
      name,
      {
        title: entry.title,
        description:
          `${entry.description} ` +
          `(admin API: ${entry.method} /api/${entry.path}). ` +
          (readOnly
            ? "Read-only."
            : entry.destructive
              ? "Requires the MCP write key and confirm: true — show the human what will change first."
              : "Requires the MCP write key."),
        scope: readOnly ? "read" : "write",
        readOnly,
        destructive: entry.destructive ?? false,
        idempotent: entry.method === "GET" || entry.method === "PUT" || entry.method === "PATCH",
        inputSchema: {
          ...Object.fromEntries(
            params.map((param) => [
              param,
              z.string().describe(`Path parameter "${param}"`),
            ]),
          ),
          ...(entry.query
            ? {
                query: z
                  .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
                  .optional()
                  .describe(`Query parameters: ${entry.query}`),
              }
            : {}),
          ...(entry.body
            ? {
                body: z
                  .record(z.string(), z.unknown())
                  .optional()
                  .describe(`JSON body fields: ${entry.body}`),
              }
            : {}),
          ...(entry.destructive
            ? {
                confirm: z
                  .literal(true)
                  .describe("Must be true. Only set after the human has approved this action."),
              }
            : {}),
        },
      },
      async (args) => {
        const { query, body, confirm: _confirm, ...rest } = args as Record<string, unknown>;
        const values: Record<string, string> = {};
        for (const param of params) {
          const value = rest[param];
          if (typeof value !== "string" || !value) {
            throw new McpToolError(400, `Missing path parameter "${param}"`);
          }
          values[param] = value;
        }
        return callAdminRoute(
          {
            path: entry.path,
            method: entry.method,
            params: values,
            query: query as Record<string, string | number | boolean> | undefined,
            body: body as Record<string, unknown> | undefined,
          },
          auth,
        );
      },
    );
  }
}

/** Exposed for the docs and for tests. */
export const ADMIN_API_TOOL_COUNT = ENTRIES.length;
