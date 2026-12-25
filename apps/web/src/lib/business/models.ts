import mongoose, { Schema, type Model } from "mongoose";

const Oid = Schema.Types.ObjectId;

function defineModel(name: string, schema: Schema): Model<any> {
  return ((mongoose.models as Record<string, Model<any>>)[name] ??
    mongoose.model(name, schema)) as Model<any>;
}

const BusinessUserSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true, unique: true },
    passwordHash: { type: String, required: true },
    globalRole: { type: String, enum: ["super_admin", "member"], default: "member", index: true },
    status: { type: String, enum: ["active", "suspended"], default: "active", index: true },
    mustChangePassword: { type: Boolean, default: false },
    title: { type: String, default: "" },
    avatarUrl: { type: String, default: "" },
    lastLoginAt: { type: Date },
    passwordChangedAt: { type: Date },
    createdBy: { type: Oid, ref: "BusinessUser" },
    updatedBy: { type: Oid, ref: "BusinessUser" },
  },
  { timestamps: true }
);

const BusinessSessionSchema = new Schema(
  {
    userId: { type: Oid, ref: "BusinessUser", required: true, index: true },
    sessionId: { type: String, required: true },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
    lastSeenAt: { type: Date, default: Date.now },
    ip: { type: String, default: "" },
    userAgent: { type: String, default: "" },
  },
  { timestamps: true }
);
BusinessSessionSchema.index({ userId: 1, sessionId: 1 }, { unique: true });

const BusinessAuditLogSchema = new Schema(
  {
    actorUserId: { type: Oid, ref: "BusinessUser" },
    actorName: { type: String, default: "" },
    actorEmail: { type: String, default: "" },
    actorSource: { type: String, enum: ["web", "mcp"], default: "web" },
    action: { type: String, required: true, index: true },
    entityType: { type: String, default: "" },
    entityId: { type: String, default: "" },
    projectId: { type: Oid, ref: "BusinessProject", index: true },
    meta: { type: Schema.Types.Mixed, default: {} },
    ip: { type: String, default: "" },
    userAgent: { type: String, default: "" },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);
BusinessAuditLogSchema.index({ createdAt: -1 });

const BusinessProjectSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true },
    code: { type: String, default: "" },
    description: { type: String, default: "" },
    status: {
      type: String,
      enum: ["planning", "active", "on_hold", "completed", "archived"],
      default: "active",
      index: true,
    },
    priority: { type: String, enum: ["low", "medium", "high", "critical"], default: "medium" },
    ownerUserId: { type: Oid, ref: "BusinessUser" },
    startDate: { type: Date },
    dueDate: { type: Date },
    tags: { type: [String], default: [] },
    color: { type: String, default: "#b4f46a" },
    createdBy: { type: Oid, ref: "BusinessUser" },
  },
  { timestamps: true }
);

const BusinessPositionSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true },
    description: { type: String, default: "" },
    isSystem: { type: Boolean, default: false },
    createdBy: { type: Oid, ref: "BusinessUser" },
  },
  { timestamps: true }
);

const BusinessProjectMemberSchema = new Schema(
  {
    projectId: { type: Oid, ref: "BusinessProject", required: true, index: true },
    userId: { type: Oid, ref: "BusinessUser", required: true, index: true },
    positionId: { type: Oid, ref: "BusinessPosition" },
    positionName: { type: String, default: "" },
    projectRole: {
      type: String,
      enum: ["project_owner", "project_lead", "contributor", "viewer"],
      default: "contributor",
    },
    isPrimaryOwner: { type: Boolean, default: false },
    joinedAt: { type: Date, default: Date.now },
    removedAt: { type: Date },
    createdBy: { type: Oid, ref: "BusinessUser" },
  },
  { timestamps: true }
);
BusinessProjectMemberSchema.index({ projectId: 1, userId: 1 }, { unique: true });

const BusinessTaskSchema = new Schema(
  {
    projectId: { type: Oid, ref: "BusinessProject", required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    status: {
      type: String,
      enum: ["todo", "in_progress", "blocked", "review", "done", "cancelled"],
      default: "todo",
      index: true,
    },
    priority: { type: String, enum: ["low", "medium", "high", "urgent"], default: "medium", index: true },
    progressPercent: { type: Number, min: 0, max: 100, default: 0 },
    assigneeUserId: { type: Oid, ref: "BusinessUser", index: true },
    assigneePositionId: { type: Oid, ref: "BusinessPosition" },
    createdBy: { type: Oid, ref: "BusinessUser" },
    watcherUserIds: { type: [Oid], ref: "BusinessUser", default: [] },
    startDate: { type: Date },
    dueDate: { type: Date, index: true },
    completedAt: { type: Date },
    quarter: { type: String, index: true },
    goalId: { type: Oid, ref: "BusinessGoal" },
    kpiId: { type: Oid, ref: "BusinessKpiDefinition" },
    labels: { type: [String], default: [] },
    blockerReason: { type: String, default: "" },
    lastCommentAt: { type: Date },
  },
  { timestamps: true }
);
BusinessTaskSchema.index({ projectId: 1, status: 1 });

const BusinessTaskCommentSchema = new Schema(
  {
    taskId: { type: Oid, ref: "BusinessTask", required: true, index: true },
    projectId: { type: Oid, ref: "BusinessProject", required: true, index: true },
    authorUserId: { type: Oid, ref: "BusinessUser", required: true },
    body: { type: String, required: true },
    mentionsUserIds: { type: [Oid], ref: "BusinessUser", default: [] },
  },
  { timestamps: true }
);

const BusinessTaskActivitySchema = new Schema(
  {
    taskId: { type: Oid, ref: "BusinessTask", required: true, index: true },
    projectId: { type: Oid, ref: "BusinessProject", required: true, index: true },
    actorUserId: { type: Oid, ref: "BusinessUser" },
    type: { type: String, required: true },
    meta: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

const BusinessGoalSchema = new Schema(
  {
    projectId: { type: Oid, ref: "BusinessProject", index: true }, // null = company goal
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    quarter: { type: String, required: true, index: true },
    year: { type: Number, required: true },
    quarterNumber: { type: Number, required: true },
    ownerUserId: { type: Oid, ref: "BusinessUser" },
    status: {
      type: String,
      enum: ["draft", "active", "completed", "missed", "cancelled"],
      default: "active",
    },
    progressPercent: { type: Number, min: 0, max: 100, default: 0 },
    startDate: { type: Date },
    endDate: { type: Date },
    createdBy: { type: Oid, ref: "BusinessUser" },
  },
  { timestamps: true }
);

const BusinessKpiDefinitionSchema = new Schema(
  {
    projectId: { type: Oid, ref: "BusinessProject", index: true }, // null = global standard
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    category: { type: String, default: "ops" },
    unit: { type: String, default: "count" },
    direction: {
      type: String,
      enum: ["higher_is_better", "lower_is_better", "target_exact"],
      default: "higher_is_better",
    },
    targetValue: { type: Number, required: true },
    baselineValue: { type: Number },
    cadence: { type: String, enum: ["daily", "weekly", "monthly", "quarterly"], default: "monthly" },
    quarter: { type: String, index: true },
    year: { type: Number },
    ownerUserId: { type: Oid, ref: "BusinessUser" },
    ownerPositionId: { type: Oid, ref: "BusinessPosition" },
    formula: { type: String, default: "" },
    weight: { type: Number, min: 1, max: 10, default: 1 },
    status: { type: String, enum: ["active", "archived"], default: "active" },
    createdBy: { type: Oid, ref: "BusinessUser" },
  },
  { timestamps: true }
);

const BusinessKpiEntrySchema = new Schema(
  {
    kpiId: { type: Oid, ref: "BusinessKpiDefinition", required: true, index: true },
    projectId: { type: Oid, ref: "BusinessProject", index: true },
    periodStart: { type: Date, required: true },
    periodEnd: { type: Date, required: true },
    periodLabel: { type: String, required: true },
    actualValue: { type: Number, required: true },
    targetValueSnapshot: { type: Number, required: true },
    progressPercent: { type: Number, min: 0, max: 100, default: 0 },
    status: {
      type: String,
      enum: ["on_track", "at_risk", "off_track", "achieved"],
      default: "on_track",
    },
    note: { type: String, default: "" },
    evidenceUrl: { type: String, default: "" },
    updatedBy: { type: Oid, ref: "BusinessUser" },
  },
  { timestamps: true }
);
BusinessKpiEntrySchema.index({ kpiId: 1, periodLabel: 1 }, { unique: true });

const BusinessNotificationSchema = new Schema(
  {
    userId: { type: Oid, ref: "BusinessUser", required: true, index: true },
    type: { type: String, required: true },
    title: { type: String, required: true },
    body: { type: String, default: "" },
    entityType: { type: String, default: "" },
    entityId: { type: String, default: "" },
    projectId: { type: Oid, ref: "BusinessProject" },
    isRead: { type: Boolean, default: false, index: true },
    readAt: { type: Date },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);
BusinessNotificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });

const BusinessDecisionSchema = new Schema(
  {
    projectId: { type: Oid, ref: "BusinessProject", required: true, index: true },
    title: { type: String, required: true },
    body: { type: String, default: "" },
    decidedBy: { type: Oid, ref: "BusinessUser" },
  },
  { timestamps: true }
);

export const BusinessUser = defineModel("BusinessUser", BusinessUserSchema);
export const BusinessSession = defineModel("BusinessSession", BusinessSessionSchema);
export const BusinessAuditLog = defineModel("BusinessAuditLog", BusinessAuditLogSchema);
export const BusinessProject = defineModel("BusinessProject", BusinessProjectSchema);
export const BusinessPosition = defineModel("BusinessPosition", BusinessPositionSchema);
export const BusinessProjectMember = defineModel("BusinessProjectMember", BusinessProjectMemberSchema);
export const BusinessTask = defineModel("BusinessTask", BusinessTaskSchema);
export const BusinessTaskComment = defineModel("BusinessTaskComment", BusinessTaskCommentSchema);
export const BusinessTaskActivity = defineModel("BusinessTaskActivity", BusinessTaskActivitySchema);
export const BusinessGoal = defineModel("BusinessGoal", BusinessGoalSchema);
export const BusinessKpiDefinition = defineModel("BusinessKpiDefinition", BusinessKpiDefinitionSchema);
export const BusinessKpiEntry = defineModel("BusinessKpiEntry", BusinessKpiEntrySchema);
export const BusinessNotification = defineModel("BusinessNotification", BusinessNotificationSchema);
export const BusinessDecision = defineModel("BusinessDecision", BusinessDecisionSchema);
