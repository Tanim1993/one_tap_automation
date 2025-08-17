import type { Express } from "express";
import { createServer, type Server } from "http";
import multer from "multer";
import { storage } from "./storage";
import { setupAuth, isAuthenticated } from "./replitAuth";
import { insertProjectSchema, insertProjectAssignmentSchema, insertTestExecutionSchema } from "@shared/schema";
import { testRunner } from "./services/testRunner";

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['application/json', 'text/plain', 'application/octet-stream'];
    const allowedExtensions = ['.json', '.env'];
    
    const hasValidType = allowedTypes.includes(file.mimetype);
    const hasValidExtension = allowedExtensions.some(ext => file.originalname.toLowerCase().endsWith(ext));
    
    if (hasValidType || hasValidExtension) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only JSON and ENV files are allowed.'));
    }
  },
});

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth middleware
  await setupAuth(app);

  // Auth routes
  app.get('/api/auth/user', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Test route to create admin session (development only)
  app.post('/api/auth/test-admin', async (req, res) => {
    if (process.env.NODE_ENV !== 'development') {
      return res.status(404).json({ message: 'Not found' });
    }

    try {
      // Get or create admin user
      let adminUser = await storage.getUser('admin-001');
      if (!adminUser) {
        adminUser = await storage.upsertUser({
          id: 'admin-001',
          email: 'admin@testflow.com',
          firstName: 'Admin',
          lastName: 'User',
          role: 'admin',
        });
      }

      // Create test session manually
      const testUser = {
        claims: {
          sub: 'admin-001',
          email: 'admin@testflow.com',
          first_name: 'Admin',
          last_name: 'User',
          exp: Math.floor(Date.now() / 1000) + 3600, // 1 hour
        },
        access_token: 'test-token',
        expires_at: Math.floor(Date.now() / 1000) + 3600,
      };

      // Manually log in the user
      req.login(testUser, (err) => {
        if (err) {
          console.error('Login error:', err);
          return res.status(500).json({ message: 'Login failed' });
        }
        res.json({ success: true, user: adminUser, redirect: '/' });
      });
    } catch (error) {
      console.error('Test admin creation error:', error);
      res.status(500).json({ message: 'Failed to create test admin' });
    }
  });

  // Test route to create user session (development only)
  app.post('/api/auth/test-user', async (req, res) => {
    if (process.env.NODE_ENV !== 'development') {
      return res.status(404).json({ message: 'Not found' });
    }

    try {
      // Get or create test user
      let testUser = await storage.getUser('user-001');
      if (!testUser) {
        testUser = await storage.upsertUser({
          id: 'user-001',
          email: 'user@testflow.com',
          firstName: 'Test',
          lastName: 'User',
          role: 'user',
        });
      }

      // Create test session manually
      const userSession = {
        claims: {
          sub: 'user-001',
          email: 'user@testflow.com',
          first_name: 'Test',
          last_name: 'User',
          exp: Math.floor(Date.now() / 1000) + 3600, // 1 hour
        },
        access_token: 'test-token',
        expires_at: Math.floor(Date.now() / 1000) + 3600,
      };

      // Manually log in the user
      req.login(userSession, (err) => {
        if (err) {
          console.error('Login error:', err);
          return res.status(500).json({ message: 'Login failed' });
        }
        res.json({ success: true, user: testUser, redirect: '/' });
      });
    } catch (error) {
      console.error('Test user creation error:', error);
      res.status(500).json({ message: 'Failed to create test user' });
    }
  });

  // Admin routes
  app.get('/api/admin/stats', isAuthenticated, async (req: any, res) => {
    try {
      const user = await storage.getUser(req.user.claims.sub);
      if (user?.role !== 'admin') {
        return res.status(403).json({ message: 'Forbidden' });
      }

      const stats = await storage.getAdminStats();
      res.json(stats);
    } catch (error) {
      console.error('Error fetching admin stats:', error);
      res.status(500).json({ message: 'Failed to fetch statistics' });
    }
  });

  app.get('/api/admin/projects', isAuthenticated, async (req: any, res) => {
    try {
      const user = await storage.getUser(req.user.claims.sub);
      if (user?.role !== 'admin') {
        return res.status(403).json({ message: 'Forbidden' });
      }

      const projects = await storage.getProjects();
      res.json(projects);
    } catch (error) {
      console.error('Error fetching projects:', error);
      res.status(500).json({ message: 'Failed to fetch projects' });
    }
  });

  app.post('/api/admin/projects', isAuthenticated, upload.fields([
    { name: 'configuration', maxCount: 1 },
    { name: 'environment', maxCount: 1 }
  ]), async (req: any, res) => {
    try {
      console.log('Create project request body:', req.body);
      console.log('Create project files:', req.files);
      
      const user = await storage.getUser(req.user.claims.sub);
      if (user?.role !== 'admin') {
        return res.status(403).json({ message: 'Forbidden' });
      }

      const files = req.files as { [fieldname: string]: Express.Multer.File[] };
      let configuration = null;
      let environmentVariables: Record<string, any> | null = null;

      // Parse configuration file
      if (files.configuration && files.configuration[0]) {
        const configFile = files.configuration[0];
        try {
          configuration = JSON.parse(configFile.buffer.toString('utf8'));
        } catch (error) {
          return res.status(400).json({ message: 'Invalid configuration file format' });
        }
      }

      // Parse environment file
      if (files.environment && files.environment[0]) {
        const envFile = files.environment[0];
        try {
          const envContent = envFile.buffer.toString('utf8');
          if (envFile.originalname.endsWith('.json')) {
            environmentVariables = JSON.parse(envContent);
          } else {
            // Parse .env format
            environmentVariables = {} as Record<string, string>;
            envContent.split('\n').forEach(line => {
              const [key, ...valueParts] = line.split('=');
              if (key && valueParts.length > 0) {
                (environmentVariables as Record<string, string>)[key.trim()] = valueParts.join('=').trim();
              }
            });
          }
        } catch (error) {
          return res.status(400).json({ message: 'Invalid environment file format' });
        }
      }

      const projectData = {
        name: req.body.name,
        description: req.body.description,
        testingTool: req.body.testingTool,
        status: req.body.status,
        configuration,
        environmentVariables,
        createdBy: req.user.claims.sub,
      };

      console.log('Project data before validation:', projectData);
      
      // Validate data without createdBy for form, then add it
      const dataWithoutCreatedBy = { ...projectData };
      delete dataWithoutCreatedBy.createdBy;
      
      const validatedData = {
        ...insertProjectSchema.omit({ createdBy: true }).parse(dataWithoutCreatedBy),
        createdBy: req.user.claims.sub,
      };
      console.log('Validated project data:', validatedData);
      const project = await storage.createProject(validatedData);

      // Assign users to project if provided
      if (req.body.assignedUsers) {
        const userIds = JSON.parse(req.body.assignedUsers);
        console.log('Assigning users to project:', userIds);
        for (const userId of userIds) {
          console.log('Assigning user:', userId, 'to project:', project.id);
          await storage.assignUserToProject({
            projectId: project.id,
            userId,
          });
        }
      }

      res.json(project);
    } catch (error) {
      console.error('Error creating project:', error);
      res.status(500).json({ message: 'Failed to create project' });
    }
  });

  app.put('/api/admin/projects/:id', isAuthenticated, async (req: any, res) => {
    try {
      const user = await storage.getUser(req.user.claims.sub);
      if (user?.role !== 'admin') {
        return res.status(403).json({ message: 'Forbidden' });
      }

      const projectId = req.params.id;
      const updates = req.body;
      
      const project = await storage.updateProject(projectId, updates);
      res.json(project);
    } catch (error) {
      console.error('Error updating project:', error);
      res.status(500).json({ message: 'Failed to update project' });
    }
  });

  app.delete('/api/admin/projects/:id', isAuthenticated, async (req: any, res) => {
    try {
      const user = await storage.getUser(req.user.claims.sub);
      if (user?.role !== 'admin') {
        return res.status(403).json({ message: 'Forbidden' });
      }

      const projectId = req.params.id;
      await storage.deleteProject(projectId);
      res.json({ message: 'Project deleted successfully' });
    } catch (error) {
      console.error('Error deleting project:', error);
      res.status(500).json({ message: 'Failed to delete project' });
    }
  });

  app.get('/api/admin/users', isAuthenticated, async (req: any, res) => {
    try {
      const user = await storage.getUser(req.user.claims.sub);
      if (user?.role !== 'admin') {
        return res.status(403).json({ message: 'Forbidden' });
      }

      const users = await storage.getAllUsers();
      res.json(users);
    } catch (error) {
      console.error('Error fetching users:', error);
      res.status(500).json({ message: 'Failed to fetch users' });
    }
  });

  // User routes
  app.get('/api/user/stats', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const stats = await storage.getUserStats(userId);
      res.json(stats);
    } catch (error) {
      console.error('Error fetching user stats:', error);
      res.status(500).json({ message: 'Failed to fetch statistics' });
    }
  });

  app.get('/api/user/projects', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const projects = await storage.getUserProjects(userId);
      res.json(projects);
    } catch (error) {
      console.error('Error fetching user projects:', error);
      res.status(500).json({ message: 'Failed to fetch projects' });
    }
  });

  app.get('/api/user/projects/:id', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const projectId = req.params.id;

      // Get all user projects to check access
      const userProjects = await storage.getUserProjects(userId);
      const project = userProjects.find(p => p.id === projectId);

      if (!project) {
        return res.status(404).json({ message: 'Project not found or not accessible' });
      }

      res.json(project);
    } catch (error) {
      console.error('Error fetching user project:', error);
      res.status(500).json({ message: 'Failed to fetch project' });
    }
  });

  app.post('/api/user/projects/:id/execute', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const projectId = req.params.id;

      // Get project details
      const project = await storage.getProject(projectId);
      if (!project) {
        return res.status(404).json({ message: 'Project not found' });
      }

      // Check if user is assigned to this project
      const isAssigned = project.assignments.some(a => a.userId === userId);
      if (!isAssigned) {
        return res.status(403).json({ message: 'Not assigned to this project' });
      }

      // Create test execution record
      const execution = await storage.createTestExecution({
        projectId,
        userId,
        status: 'running',
      });

      // Execute test asynchronously
      testRunner.executeTest(execution.id, project)
        .then(async (results) => {
          console.log('Test execution completed successfully:', results);
          await storage.updateTestExecution(execution.id, {
            status: 'completed',
            results,
            duration: results.duration,
          });
        })
        .catch(async (error) => {
          console.error('Test execution failed:', error);
          console.error('Error details:', error.stack);
          await storage.updateTestExecution(execution.id, {
            status: 'failed',
            errorMessage: error.message,
          });
        });

      res.json(execution);
    } catch (error) {
      console.error('Error starting test execution:', error);
      res.status(500).json({ message: 'Failed to start test execution' });
    }
  });

  app.get('/api/user/executions/:id', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const executionId = req.params.id;

      const executions = await storage.getUserTestExecutions(userId);
      const execution = executions.find(e => e.id === executionId);

      if (!execution) {
        return res.status(404).json({ message: 'Execution not found' });
      }

      res.json(execution);
    } catch (error) {
      console.error('Error fetching execution:', error);
      res.status(500).json({ message: 'Failed to fetch execution' });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
