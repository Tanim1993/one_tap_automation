import { sql } from 'drizzle-orm';
import { relations } from 'drizzle-orm';
import {
  index,
  jsonb,
  pgTable,
  timestamp,
  varchar,
  text,
  pgEnum,
  integer,
  boolean,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Session storage table.
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// User storage table.
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").unique(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  role: varchar("role").default("user"), // admin, user
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Project status enum
export const projectStatusEnum = pgEnum('project_status', ['active', 'inactive', 'draft']);

// Testing tool enum
export const testingToolEnum = pgEnum('testing_tool', ['postman', 'playwright', 'selenium', 'cypress', 'jest', 'mocha', 'k6']);

// Export format enum
export const exportFormatEnum = pgEnum('export_format', ['json', 'xml', 'csv', 'pdf', 'html']);

// Projects table
export const projects = pgTable("projects", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name").notNull(),
  description: text("description"),
  testingTool: testingToolEnum("testing_tool").notNull(),
  status: projectStatusEnum("project_status").default('draft'),
  configuration: jsonb("configuration"), // Store JSON/ENV file contents
  environmentVariables: jsonb("environment_variables"),
  createdBy: varchar("created_by").notNull().references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Project assignments table (many-to-many between users and projects)
export const projectAssignments = pgTable("project_assignments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  projectId: varchar("project_id").notNull().references(() => projects.id, { onDelete: 'cascade' }),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  assignedAt: timestamp("assigned_at").defaultNow(),
});

// Test execution status enum
export const executionStatusEnum = pgEnum('execution_status', ['pending', 'running', 'completed', 'failed']);

// Test executions table
export const testExecutions = pgTable("test_executions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  projectId: varchar("project_id").notNull().references(() => projects.id, { onDelete: 'cascade' }),
  userId: varchar("user_id").notNull().references(() => users.id),
  status: executionStatusEnum("execution_status").default('pending'),
  results: jsonb("results"), // Store test results
  htmlReport: text("html_report"), // Store Newman HTML report
  duration: integer("duration"), // Duration in milliseconds
  startedAt: timestamp("started_at").defaultNow(),
  completedAt: timestamp("completed_at"),
  errorMessage: text("error_message"),
  metadata: jsonb("metadata"), // Additional execution metadata
});

// Dashboard widgets table for customizable insights
export const dashboardWidgets = pgTable("dashboard_widgets", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  type: varchar("type").notNull(), // 'chart', 'metric', 'timeline', 'summary'
  title: varchar("title").notNull(),
  config: jsonb("config").notNull(), // Widget configuration
  position: jsonb("position").notNull(), // { x, y, width, height }
  isVisible: boolean("is_visible").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Export history table for tracking export requests
export const exportHistory = pgTable("export_history", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id),
  executionId: varchar("execution_id").references(() => testExecutions.id),
  format: exportFormatEnum("format").notNull(),
  fileName: varchar("file_name").notNull(),
  filePath: varchar("file_path"), // For large files stored on disk
  metadata: jsonb("metadata"), // Export settings and filters
  createdAt: timestamp("created_at").defaultNow(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  createdProjects: many(projects),
  projectAssignments: many(projectAssignments),
  testExecutions: many(testExecutions),
  dashboardWidgets: many(dashboardWidgets),
  exportHistory: many(exportHistory),
}));

export const projectsRelations = relations(projects, ({ one, many }) => ({
  createdBy: one(users, { fields: [projects.createdBy], references: [users.id] }),
  assignments: many(projectAssignments),
  executions: many(testExecutions),
}));

export const projectAssignmentsRelations = relations(projectAssignments, ({ one }) => ({
  project: one(projects, { fields: [projectAssignments.projectId], references: [projects.id] }),
  user: one(users, { fields: [projectAssignments.userId], references: [users.id] }),
}));

export const testExecutionsRelations = relations(testExecutions, ({ one, many }) => ({
  project: one(projects, { fields: [testExecutions.projectId], references: [projects.id] }),
  user: one(users, { fields: [testExecutions.userId], references: [users.id] }),
  exports: many(exportHistory),
}));

export const dashboardWidgetsRelations = relations(dashboardWidgets, ({ one }) => ({
  user: one(users, { fields: [dashboardWidgets.userId], references: [users.id] }),
}));

export const exportHistoryRelations = relations(exportHistory, ({ one }) => ({
  user: one(users, { fields: [exportHistory.userId], references: [users.id] }),
  execution: one(testExecutions, { fields: [exportHistory.executionId], references: [testExecutions.id] }),
}));

// Schema types
export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;

// Notification system tables
export const notificationSettings = pgTable("notification_settings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id).notNull(),
  
  // Email settings
  emailEnabled: varchar("email_enabled").default("true"), // "true" | "false"
  emailAddress: varchar("email_address"),
  
  // WhatsApp settings  
  whatsappEnabled: varchar("whatsapp_enabled").default("false"),
  whatsappNumber: varchar("whatsapp_number"),
  
  // Teams settings
  teamsEnabled: varchar("teams_enabled").default("false"),
  teamsWebhookUrl: varchar("teams_webhook_url"),
  teamsChannelName: varchar("teams_channel_name"),
  
  // Notification preferences
  testCompletionEnabled: varchar("test_completion_enabled").default("true"),
  testFailureEnabled: varchar("test_failure_enabled").default("true"),
  dailySummaryEnabled: varchar("daily_summary_enabled").default("false"),
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const notifications = pgTable("notifications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id).notNull(),
  projectId: varchar("project_id").references(() => projects.id),
  executionId: varchar("execution_id").references(() => testExecutions.id),
  
  type: varchar("type").notNull(), // "test_completion" | "test_failure" | "daily_summary"
  title: varchar("title").notNull(),
  message: varchar("message").notNull(),
  
  // Delivery status
  emailSent: varchar("email_sent").default("false"),
  whatsappSent: varchar("whatsapp_sent").default("false"),
  teamsSent: varchar("teams_sent").default("false"),
  
  // Error tracking
  emailError: varchar("email_error"),
  whatsappError: varchar("whatsapp_error"),
  teamsError: varchar("teams_error"),
  
  createdAt: timestamp("created_at").defaultNow(),
});

export type NotificationSettings = typeof notificationSettings.$inferSelect;
export type InsertNotificationSettings = typeof notificationSettings.$inferInsert;
export type Notification = typeof notifications.$inferSelect;
export type InsertNotification = typeof notifications.$inferInsert;

export const insertProjectSchema = createInsertSchema(projects).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertProject = z.infer<typeof insertProjectSchema>;
export type Project = typeof projects.$inferSelect;

export const insertProjectAssignmentSchema = createInsertSchema(projectAssignments).omit({
  id: true,
  assignedAt: true,
});
export type InsertProjectAssignment = z.infer<typeof insertProjectAssignmentSchema>;
export type ProjectAssignment = typeof projectAssignments.$inferSelect;

export const insertTestExecutionSchema = createInsertSchema(testExecutions).omit({
  id: true,
  startedAt: true,
  completedAt: true,
});
export type InsertTestExecution = z.infer<typeof insertTestExecutionSchema>;
export type TestExecution = typeof testExecutions.$inferSelect;

// Extended types for API responses
export type ProjectWithAssignments = Project & {
  assignments: (ProjectAssignment & { user: User })[];
  createdBy: User;
  _count?: {
    executions: number;
  };
  lastExecution?: TestExecution;
};

export type UserProject = Project & {
  lastExecution?: TestExecution;
  executionCount: number;
};

// New schema types for features
export const insertDashboardWidgetSchema = createInsertSchema(dashboardWidgets).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertDashboardWidget = z.infer<typeof insertDashboardWidgetSchema>;
export type DashboardWidget = typeof dashboardWidgets.$inferSelect;

export const insertExportHistorySchema = createInsertSchema(exportHistory).omit({
  id: true,
  createdAt: true,
});
export type InsertExportHistory = z.infer<typeof insertExportHistorySchema>;
export type ExportHistory = typeof exportHistory.$inferSelect;

// Define interfaces for test execution
export interface TestResults {
  duration: number;
  totalTests: number;
  passedTests: number;
  failedTests: number;
  tests: TestDetail[];
  htmlReport?: string; // Add htmlReport to TestResults interface
}

export interface TestDetail {
  id: string;
  name: string;
  method?: string;
  url?: string;
  status: 'passed' | 'failed' | 'skipped';
  duration: number;
  error?: string;
  response?: any;
}
