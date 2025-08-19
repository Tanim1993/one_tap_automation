import {
  users,
  projects,
  projectAssignments,
  testExecutions,
  dashboardWidgets,
  exportHistory,
  type User,
  type UpsertUser,
  type Project,
  type InsertProject,
  type ProjectAssignment,
  type InsertProjectAssignment,
  type TestExecution,
  type InsertTestExecution,
  type ProjectWithAssignments,
  type UserProject,
  type DashboardWidget,
  type InsertDashboardWidget,
  type ExportHistory,
  type InsertExportHistory,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, count, and, sql } from "drizzle-orm";

export interface IStorage {
  // User operations
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  getAllUsers(): Promise<User[]>;
  
  // Project operations
  createProject(project: InsertProject): Promise<Project>;
  getProjects(): Promise<ProjectWithAssignments[]>;
  getProject(id: string): Promise<ProjectWithAssignments | undefined>;
  updateProject(id: string, project: Partial<InsertProject>): Promise<Project>;
  deleteProject(id: string): Promise<void>;
  
  // Project assignment operations
  assignUserToProject(assignment: InsertProjectAssignment): Promise<ProjectAssignment>;
  removeUserFromProject(projectId: string, userId: string): Promise<void>;
  getUserProjects(userId: string): Promise<UserProject[]>;
  
  // Test execution operations
  createTestExecution(execution: InsertTestExecution): Promise<TestExecution>;
  updateTestExecution(id: string, execution: Partial<InsertTestExecution>): Promise<TestExecution>;
  getTestExecutions(projectId: string): Promise<TestExecution[]>;
  getUserTestExecutions(userId: string): Promise<TestExecution[]>;
  getUserTestExecutionsWithProjects(userId: string): Promise<any[]>;
  getLatestTestExecution(projectId: string): Promise<TestExecution | undefined>;
  
  // Statistics
  getAdminStats(): Promise<{
    totalProjects: number;
    activeUsers: number;
    testsToday: number;
    successRate: number;
  }>;
  
  getUserStats(userId: string): Promise<{
    assignedProjects: number;
    testsToday: number;
    successRate: number;
    failures: number;
  }>;

  // Dashboard widget operations
  createDashboardWidget(widget: InsertDashboardWidget): Promise<DashboardWidget>;
  updateDashboardWidget(id: string, widget: Partial<InsertDashboardWidget>): Promise<DashboardWidget>;
  deleteDashboardWidget(id: string): Promise<void>;
  getDashboardWidgets(userId: string): Promise<DashboardWidget[]>;

  // Export operations
  createExportHistory(exportData: InsertExportHistory): Promise<ExportHistory>;
  getExportHistory(userId: string): Promise<ExportHistory[]>;
  

}

export class DatabaseStorage implements IStorage {
  // User operations
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          email: userData.email,
          firstName: userData.firstName,
          lastName: userData.lastName,
          profileImageUrl: userData.profileImageUrl,
          role: userData.role || 'user',
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  async getAllUsers(): Promise<User[]> {
    return await db.select().from(users).orderBy(users.firstName, users.lastName);
  }

  // Project operations
  async createProject(projectData: InsertProject): Promise<Project> {
    const [project] = await db
      .insert(projects)
      .values(projectData)
      .returning();
    return project;
  }

  async getProjects(): Promise<ProjectWithAssignments[]> {
    const projectsWithData = await db
      .select({
        project: projects,
        creator: users,
        assignmentId: projectAssignments.id,
        assignedUser: {
          id: sql`assigned_user.id`.as('assigned_user_id'),
          email: sql`assigned_user.email`.as('assigned_user_email'),
          firstName: sql`assigned_user.first_name`.as('assigned_user_first_name'),
          lastName: sql`assigned_user.last_name`.as('assigned_user_last_name'),
          profileImageUrl: sql`assigned_user.profile_image_url`.as('assigned_user_profile_image_url'),
        },
        lastExecution: sql`
          (SELECT row_to_json(t) FROM (
            SELECT id, execution_status, started_at, completed_at, duration
            FROM test_executions 
            WHERE project_id = ${projects.id}
            ORDER BY started_at DESC 
            LIMIT 1
          ) t)
        `.as('last_execution'),
      })
      .from(projects)
      .leftJoin(users, eq(projects.createdBy, users.id))
      .leftJoin(projectAssignments, eq(projects.id, projectAssignments.projectId))
      .leftJoin(sql`users as assigned_user`, sql`project_assignments.user_id = assigned_user.id`)
      .orderBy(desc(projects.createdAt));

    // Group by project
    const projectMap = new Map<string, ProjectWithAssignments>();
    
    for (const row of projectsWithData) {
      const projectId = row.project.id;
      
      if (!projectMap.has(projectId)) {
        projectMap.set(projectId, {
          ...row.project,
          createdBy: row.creator!,
          assignments: [],
          lastExecution: (row.lastExecution as any) || undefined,
        });
      }

      if (row.assignmentId && (row.assignedUser as any)?.assigned_user_id) {
        const project = projectMap.get(projectId)!;
        const assignedUser = row.assignedUser as any;
        project.assignments.push({
          id: row.assignmentId,
          projectId: projectId,
          userId: assignedUser.assigned_user_id,
          assignedAt: new Date(),
          user: {
            id: assignedUser.assigned_user_id,
            email: assignedUser.assigned_user_email,
            firstName: assignedUser.assigned_user_first_name,
            lastName: assignedUser.assigned_user_last_name,
            profileImageUrl: assignedUser.assigned_user_profile_image_url,
            role: 'user',
            createdAt: new Date(),
            updatedAt: new Date(),
          }
        });
      }
    }

    return Array.from(projectMap.values());
  }

  async getProject(id: string): Promise<ProjectWithAssignments | undefined> {
    const [project] = await db
      .select()
      .from(projects)
      .leftJoin(users, eq(projects.createdBy, users.id))
      .where(eq(projects.id, id));

    if (!project.projects) return undefined;

    const assignments = await db
      .select({
        assignment: projectAssignments,
        user: users,
      })
      .from(projectAssignments)
      .leftJoin(users, eq(projectAssignments.userId, users.id))
      .where(eq(projectAssignments.projectId, id));

    const [lastExecution] = await db
      .select()
      .from(testExecutions)
      .where(eq(testExecutions.projectId, id))
      .orderBy(desc(testExecutions.startedAt))
      .limit(1);

    return {
      ...project.projects,
      createdBy: project.users!,
      assignments: assignments.map(a => ({ ...a.assignment!, user: a.user! })),
      lastExecution,
    };
  }

  async updateProject(id: string, projectData: Partial<InsertProject>): Promise<Project> {
    const [project] = await db
      .update(projects)
      .set({ ...projectData, updatedAt: new Date() })
      .where(eq(projects.id, id))
      .returning();
    return project;
  }

  async deleteProject(id: string): Promise<void> {
    await db.delete(projects).where(eq(projects.id, id));
  }

  // Project assignment operations
  async assignUserToProject(assignmentData: InsertProjectAssignment): Promise<ProjectAssignment> {
    const [assignment] = await db
      .insert(projectAssignments)
      .values(assignmentData)
      .returning();
    return assignment;
  }

  async removeUserFromProject(projectId: string, userId: string): Promise<void> {
    await db
      .delete(projectAssignments)
      .where(and(
        eq(projectAssignments.projectId, projectId),
        eq(projectAssignments.userId, userId)
      ));
  }

  async getUserProjects(userId: string): Promise<UserProject[]> {
    const userProjects = await db
      .select({
        project: projects,
        lastExecution: sql`
          (SELECT row_to_json(t) FROM (
            SELECT id, execution_status as status, started_at, completed_at, duration, results, error_message, html_report
            FROM test_executions 
            WHERE project_id = ${projects.id} AND user_id = ${userId}
            ORDER BY started_at DESC 
            LIMIT 1
          ) t)
        `.as('last_execution'),
        executionCount: sql`
          (SELECT COUNT(*) FROM test_executions 
           WHERE project_id = ${projects.id} AND user_id = ${userId})
        `.as('execution_count'),
      })
      .from(projectAssignments)
      .leftJoin(projects, eq(projectAssignments.projectId, projects.id))
      .where(eq(projectAssignments.userId, userId))
      .orderBy(desc(projects.updatedAt));

    return userProjects.map(row => ({
      ...row.project!,
      lastExecution: row.lastExecution as TestExecution || undefined,
      executionCount: Number(row.executionCount),
    }));
  }

  // Test execution operations
  async createTestExecution(executionData: InsertTestExecution): Promise<TestExecution> {
    const [execution] = await db
      .insert(testExecutions)
      .values(executionData)
      .returning();
    return execution;
  }

  async getLatestTestExecution(projectId: string): Promise<TestExecution | undefined> {
    const [execution] = await db
      .select()
      .from(testExecutions)
      .where(eq(testExecutions.projectId, projectId))
      .orderBy(desc(testExecutions.startedAt))
      .limit(1);
    return execution;
  }

  async updateTestExecution(id: string, executionData: any): Promise<TestExecution> {
    const setData: any = {
      ...executionData,
      completedAt: new Date()
    };

    // Add htmlReport if available in results
    if (executionData.results?.htmlReport) {
      setData.htmlReport = executionData.results.htmlReport;
    }

    const [execution] = await db
      .update(testExecutions)
      .set(setData)
      .where(eq(testExecutions.id, id))
      .returning();
    return execution;
  }

  async getTestExecutions(projectId: string): Promise<TestExecution[]> {
    return await db
      .select()
      .from(testExecutions)
      .where(eq(testExecutions.projectId, projectId))
      .orderBy(desc(testExecutions.startedAt));
  }

  async getUserTestExecutions(userId: string): Promise<TestExecution[]> {
    return await db
      .select()
      .from(testExecutions)
      .where(eq(testExecutions.userId, userId))
      .orderBy(desc(testExecutions.startedAt));
  }

  async getUserTestExecutionsWithProjects(userId: string): Promise<any[]> {
    const executions = await db
      .select({
        execution: testExecutions,
        project: projects,
      })
      .from(testExecutions)
      .leftJoin(projects, eq(testExecutions.projectId, projects.id))
      .where(eq(testExecutions.userId, userId))
      .orderBy(desc(testExecutions.startedAt));

    return executions.map(row => ({
      ...row.execution,
      projectName: row.project?.name,
      project: row.project,
    }));
  }

  // Statistics
  async getAdminStats(): Promise<{
    totalProjects: number;
    activeUsers: number;
    testsToday: number;
    successRate: number;
  }> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [projectCount] = await db
      .select({ count: count() })
      .from(projects);

    const [userCount] = await db
      .select({ count: count() })
      .from(users)
      .where(eq(users.role, 'user'));

    const [todayTests] = await db
      .select({ count: count() })
      .from(testExecutions)
      .where(sql`"started_at" >= ${today}`);

    const [successTests] = await db
      .select({ count: count() })
      .from(testExecutions)
      .where(sql`execution_status = 'completed'`);

    const [totalTests] = await db
      .select({ count: count() })
      .from(testExecutions);

    const successRate = totalTests.count > 0 ? (successTests.count / totalTests.count) * 100 : 0;

    return {
      totalProjects: projectCount.count,
      activeUsers: userCount.count,
      testsToday: todayTests.count,
      successRate: Math.round(successRate * 10) / 10,
    };
  }

  async getUserStats(userId: string): Promise<{
    assignedProjects: number;
    testsToday: number;
    successRate: number;
    failures: number;
  }> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [assignedCount] = await db
      .select({ count: count() })
      .from(projectAssignments)
      .where(eq(projectAssignments.userId, userId));

    const [todayTests] = await db
      .select({ count: count() })
      .from(testExecutions)
      .where(and(
        eq(testExecutions.userId, userId),
        sql`"started_at" >= ${today}`
      ));

    const [successTests] = await db
      .select({ count: count() })
      .from(testExecutions)
      .where(and(
        eq(testExecutions.userId, userId),
        sql`execution_status = 'completed'`
      ));

    const [failedTests] = await db
      .select({ count: count() })
      .from(testExecutions)
      .where(and(
        eq(testExecutions.userId, userId),
        sql`execution_status = 'failed'`
      ));

    const [totalTests] = await db
      .select({ count: count() })
      .from(testExecutions)
      .where(eq(testExecutions.userId, userId));

    const successRate = totalTests.count > 0 ? (successTests.count / totalTests.count) * 100 : 0;

    return {
      assignedProjects: assignedCount.count,
      testsToday: todayTests.count,
      successRate: Math.round(successRate * 10) / 10,
      failures: failedTests.count,
    };
  }

  // Dashboard widget operations
  async createDashboardWidget(widget: InsertDashboardWidget): Promise<DashboardWidget> {
    const [created] = await db.insert(dashboardWidgets).values(widget).returning();
    return created;
  }

  async updateDashboardWidget(id: string, widget: Partial<InsertDashboardWidget>): Promise<DashboardWidget> {
    const [updated] = await db
      .update(dashboardWidgets)
      .set({ ...widget, updatedAt: new Date() })
      .where(eq(dashboardWidgets.id, id))
      .returning();
    return updated;
  }

  async deleteDashboardWidget(id: string): Promise<void> {
    await db.delete(dashboardWidgets).where(eq(dashboardWidgets.id, id));
  }

  async getDashboardWidgets(userId: string): Promise<DashboardWidget[]> {
    return await db
      .select()
      .from(dashboardWidgets)
      .where(and(eq(dashboardWidgets.userId, userId), eq(dashboardWidgets.isVisible, true)))
      .orderBy(dashboardWidgets.createdAt);
  }

  // Export operations
  async createExportHistory(exportData: InsertExportHistory): Promise<ExportHistory> {
    const [created] = await db.insert(exportHistory).values(exportData).returning();
    return created;
  }

  async getExportHistory(userId: string): Promise<ExportHistory[]> {
    return await db
      .select()
      .from(exportHistory)
      .where(eq(exportHistory.userId, userId))
      .orderBy(desc(exportHistory.createdAt))
      .limit(50);
  }

  // Enhanced test execution with metadata
  async getLatestExecution(projectId: string): Promise<TestExecution | undefined> {
    const [execution] = await db
      .select()
      .from(testExecutions)
      .where(eq(testExecutions.projectId, projectId))
      .orderBy(desc(testExecutions.startedAt))
      .limit(1);
    return execution;
  }
}

export const storage = new DatabaseStorage();
