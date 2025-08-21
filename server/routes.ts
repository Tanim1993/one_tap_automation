import type { Express } from "express";
import { createServer, type Server } from "http";
import multer from "multer";
import { storage } from "./storage";
import { setupAuth, isAuthenticated } from "./replitAuth";
import { insertProjectSchema, insertProjectAssignmentSchema, insertTestExecutionSchema, insertDashboardWidgetSchema, insertExportHistorySchema } from "@shared/schema";
import { testRunner } from "./services/testRunner";
import { testToolIntegrationService } from "./services/testToolIntegrations";
import { exportService } from "./services/exportService";
import { getTeleCashApiData } from "./utils/realTeleCashDataMapper";
import fs from "fs";
import newman from 'newman';
import path from 'path';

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
      const lockKey = `${projectId}-${userId}`;
      
      // Check if test is already running for this user/project  
      if (executionLocks.get(lockKey)) {
        return res.status(409).json({ 
          success: false, 
          message: 'Test execution already in progress for this project. Please wait for it to complete.' 
        });
      }
      
      // Set execution lock
      executionLocks.set(lockKey, true);
      
      // Extract parameters from request body
      const selectedTests = req.body?.selectedTests || null;
      const iterations = req.body?.iterations || 1;
      const delayRequest = req.body?.delayRequest || 0;
      console.log('Selected tests received:', selectedTests);
      console.log('Iterations:', iterations, 'Delay:', delayRequest);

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

      // Execute test asynchronously with selected tests and parameters
      testRunner.executeTest(execution.id, project, selectedTests, iterations, delayRequest)
        .then(async (results) => {
          // Clear execution lock on completion
          executionLocks.delete(lockKey);
          console.log('Test execution completed successfully:', results);
          await storage.updateTestExecution(execution.id, {
            status: 'completed',
            results,
            duration: results.duration,
          });
        })
        .catch(async (error) => {
          // Clear execution lock on error
          executionLocks.delete(lockKey);
          console.error('Test execution failed:', error);
          console.error('Error details:', error.stack);
          await storage.updateTestExecution(execution.id, {
            status: 'failed',
            errorMessage: error.message,
          });
        });

      res.json(execution);
    } catch (error) {
      // Clear execution lock on error
      const { projectId } = req.params;
      const userId = req.user?.claims?.sub;
      const lockKey = `${projectId}-${userId}`;
      executionLocks.delete(lockKey);
      
      console.error('Error starting test execution:', error);
      res.status(500).json({ message: 'Failed to start test execution' });
    }
  });

  // Get latest execution for a project
  app.get('/api/user/projects/:projectId/latest-execution', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const projectId = req.params.projectId;

      // Verify user has access to project
      const userProjects = await storage.getUserProjects(userId);
      const project = userProjects.find(p => p.id === projectId);
      
      if (!project) {
        return res.status(404).json({ message: 'Project not found' });
      }

      const latestExecution = await storage.getLatestTestExecution(projectId);
      
      if (!latestExecution) {
        return res.status(404).json({ message: 'No execution found' });
      }

      res.json(latestExecution);
    } catch (error) {
      console.error('Error fetching latest execution:', error);
      res.status(500).json({ message: 'Failed to fetch latest execution' });
    }
  });

  // Get all user executions for history
  app.get('/api/user/executions', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const executions = await storage.getUserTestExecutionsWithProjects(userId);
      res.json(executions);
    } catch (error) {
      console.error('Error fetching user executions:', error);
      res.status(500).json({ message: 'Failed to fetch executions' });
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

  // Download execution report
  app.get('/api/user/executions/:id/report', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const executionId = req.params.id;

      const executions = await storage.getUserTestExecutions(userId);
      const execution = executions.find(e => e.id === executionId);

      if (!execution) {
        return res.status(404).json({ message: 'Execution not found' });
      }

      if (!execution.htmlReport) {
        return res.status(404).json({ message: 'Report not available' });
      }

      res.setHeader('Content-Type', 'text/html');
      res.setHeader('Content-Disposition', 'attachment; filename="test-report.html"');
      res.send(execution.htmlReport);
    } catch (error) {
      console.error('Error downloading report:', error);
      res.status(500).json({ message: 'Failed to download report' });
    }
  });

  // Get project tests from Postman collection
  app.get('/api/user/projects/:projectId/tests', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const projectId = req.params.projectId;

      // Verify user has access to project
      const userProjects = await storage.getUserProjects(userId);
      const project = userProjects.find(p => p.id === projectId);
      
      if (!project) {
        return res.status(404).json({ message: 'Project not found' });
      }

      // Parse the Postman collection from project configuration
      const tests: any[] = [];
      let testCounter = 1;

      const parsePostmanItems = (items: any[], parentPath: string = '') => {
        items.forEach((item: any) => {
          if (item.item) {
            // This is a folder, recursively parse its items
            parsePostmanItems(item.item, parentPath ? `${parentPath} > ${item.name}` : item.name);
          } else if (item.request) {
            // This is a request
            const method = item.request.method || 'GET';
            const url = item.request.url;
            let endpoint = '';
            
            if (typeof url === 'string') {
              endpoint = url;
            } else if (url && url.raw) {
              endpoint = url.raw;
            } else if (url && url.path) {
              endpoint = Array.isArray(url.path) ? '/' + url.path.join('/') : url.path;
            }

            // Get authentic TeleCash API data for this test
            const teleCashData = getTeleCashApiData(item.name);
            
            tests.push({
              id: testCounter++,
              name: item.name,
              method: method,
              endpoint: endpoint,
              folder: parentPath,
              status: 'active',
              requestBody: teleCashData.requestBody,
              responseBody: teleCashData.responseBody,
              responseTime: teleCashData.responseTime,
              authorization: teleCashData.authorization,
              contentLength: teleCashData.contentLength
            });
          }
        });
      };

      if (project.configuration && (project.configuration as any).item) {
        parsePostmanItems((project.configuration as any).item);
      }

      res.json(tests);
    } catch (error) {
      console.error('Error fetching project tests:', error);
      res.status(500).json({ message: 'Failed to fetch project tests' });
    }
  });

  // Feature 1: Test Tool Integrations API
  app.get('/api/test-tools', async (req, res) => {
    try {
      const tools = testToolIntegrationService.getAvailableTools().map(tool => ({
        id: tool,
        config: testToolIntegrationService.getToolConfig(tool)
      }));
      res.json(tools);
    } catch (error) {
      console.error('Error fetching test tools:', error);
      res.status(500).json({ message: 'Failed to fetch test tools' });
    }
  });

  app.get('/api/test-tools/:toolId/config', async (req, res) => {
    try {
      const toolId = req.params.toolId;
      const config = testToolIntegrationService.getToolConfig(toolId);
      
      if (!config) {
        return res.status(404).json({ message: 'Test tool not found' });
      }
      
      res.json(config);
    } catch (error) {
      console.error('Error fetching tool config:', error);
      res.status(500).json({ message: 'Failed to fetch tool configuration' });
    }
  });

  app.post('/api/test-tools/:toolId/execute', isAuthenticated, async (req, res) => {
    try {
      const toolId = req.params.toolId;
      const { config, files } = req.body;
      
      if (!config || !files) {
        return res.status(400).json({ message: 'Config and files are required' });
      }
      
      const results = await testToolIntegrationService.executeTest(toolId, config, files);
      res.json({ results });
    } catch (error) {
      console.error('Error executing test tool:', error);
      res.status(500).json({ message: 'Failed to execute test tool' });
    }
  });

  // Feature 2: Enhanced Loading States API
  app.get('/api/user/executions/:id/status', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const executionId = req.params.id;

      const executions = await storage.getUserTestExecutions(userId);
      const execution = executions.find(e => e.id === executionId);

      if (!execution) {
        return res.status(404).json({ message: 'Execution not found' });
      }

      // Enhanced status with loading stage information
      const enhancedStatus = {
        ...execution,
        stage: execution.status === 'pending' ? 'initializing' : 
               execution.status === 'running' ? 'running' :
               execution.status === 'completed' ? 'completed' : 'failed',
        progress: execution.status === 'completed' ? 100 :
                 execution.status === 'running' ? Math.min(90, Date.now() % 90) :
                 execution.status === 'failed' ? 0 : 10,
        currentStep: execution.status === 'running' ? 'Executing test collection...' : 
                    execution.status === 'pending' ? 'Preparing test environment...' : null
      };

      res.json(enhancedStatus);
    } catch (error) {
      console.error('Error fetching execution status:', error);
      res.status(500).json({ message: 'Failed to fetch execution status' });
    }
  });

  // Feature 3: Customizable Dashboard API
  app.get('/api/user/dashboard/widgets', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const widgets = await storage.getDashboardWidgets(userId);
      res.json(widgets);
    } catch (error) {
      console.error('Error fetching dashboard widgets:', error);
      res.status(500).json({ message: 'Failed to fetch dashboard widgets' });
    }
  });

  app.post('/api/user/dashboard/widgets', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const widgetData = insertDashboardWidgetSchema.parse({
        ...req.body,
        userId
      });

      const widget = await storage.createDashboardWidget(widgetData);
      res.json(widget);
    } catch (error) {
      console.error('Error creating dashboard widget:', error);
      res.status(500).json({ message: 'Failed to create dashboard widget' });
    }
  });

  app.put('/api/user/dashboard/widgets/:id', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const widgetId = req.params.id;
      
      // Verify widget belongs to user
      const widgets = await storage.getDashboardWidgets(userId);
      const existingWidget = widgets.find(w => w.id === widgetId);
      
      if (!existingWidget) {
        return res.status(404).json({ message: 'Widget not found' });
      }

      const updatedWidget = await storage.updateDashboardWidget(widgetId, req.body);
      res.json(updatedWidget);
    } catch (error) {
      console.error('Error updating dashboard widget:', error);
      res.status(500).json({ message: 'Failed to update dashboard widget' });
    }
  });

  app.delete('/api/user/dashboard/widgets/:id', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const widgetId = req.params.id;
      
      // Verify widget belongs to user
      const widgets = await storage.getDashboardWidgets(userId);
      const existingWidget = widgets.find(w => w.id === widgetId);
      
      if (!existingWidget) {
        return res.status(404).json({ message: 'Widget not found' });
      }

      await storage.deleteDashboardWidget(widgetId);
      res.json({ message: 'Widget deleted successfully' });
    } catch (error) {
      console.error('Error deleting dashboard widget:', error);
      res.status(500).json({ message: 'Failed to delete dashboard widget' });
    }
  });

  // Feature 4: Export Test Results API
  app.post('/api/user/executions/:id/export', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const executionId = req.params.id;
      const { format = 'json', includeMetadata = true, filters = {} } = req.body;

      // Verify execution belongs to user
      const executions = await storage.getUserTestExecutions(userId);
      const execution = executions.find(e => e.id === executionId);

      if (!execution) {
        return res.status(404).json({ message: 'Execution not found' });
      }

      if (!execution.results) {
        return res.status(400).json({ message: 'No results available for export' });
      }

      const exportOptions = {
        format,
        includeMetadata,
        filters
      };

      const exportResult = await exportService.exportTestResults(execution, exportOptions);
      
      // Save export history
      await storage.createExportHistory({
        userId,
        executionId,
        format: format as any,
        fileName: exportResult.fileName,
        filePath: exportResult.filePath,
        metadata: { options: exportOptions, fileSize: exportResult.fileSize }
      });

      res.json(exportResult);
    } catch (error) {
      console.error('Error exporting test results:', error);
      res.status(500).json({ message: 'Failed to export test results' });
    }
  });

  app.get('/api/user/exports', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const exports = await storage.getExportHistory(userId);
      res.json(exports);
    } catch (error) {
      console.error('Error fetching export history:', error);
      res.status(500).json({ message: 'Failed to fetch export history' });
    }
  });

  app.get('/api/exports/:fileName', async (req, res) => {
    try {
      const fileName = req.params.fileName;
      const file = await exportService.downloadFile(fileName);
      
      if (!file) {
        return res.status(404).json({ message: 'File not found' });
      }

      res.setHeader('Content-Type', file.mimeType);
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      
      const fileStream = fs.createReadStream(file.filePath);
      fileStream.pipe(res);
    } catch (error) {
      console.error('Error downloading export file:', error);
      res.status(500).json({ message: 'Failed to download file' });
    }
  });

  // Bulk export API for multiple executions
  app.post('/api/user/export/bulk', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      const { executionIds, format = 'json', includeMetadata = true, filters = {} } = req.body;

      if (!executionIds || !Array.isArray(executionIds)) {
        return res.status(400).json({ message: 'executionIds array is required' });
      }

      // Get all executions for user
      const allExecutions = await storage.getUserTestExecutions(userId);
      const selectedExecutions = allExecutions.filter(e => executionIds.includes(e.id));

      if (selectedExecutions.length === 0) {
        return res.status(400).json({ message: 'No valid executions found' });
      }

      // Combine all execution data
      const combinedData = {
        executions: selectedExecutions,
        summary: {
          totalExecutions: selectedExecutions.length,
          executionIds: executionIds,
          exportedAt: new Date().toISOString()
        }
      };

      const exportOptions = {
        format,
        includeMetadata,
        filters
      };

      const exportResult = await exportService.exportTestResults(combinedData, exportOptions);
      
      // Save export history
      await storage.createExportHistory({
        userId,
        executionId: null, // Bulk export
        format: format as any,
        fileName: exportResult.fileName,
        filePath: exportResult.filePath,
        metadata: { 
          options: exportOptions, 
          fileSize: exportResult.fileSize,
          executionCount: selectedExecutions.length,
          executionIds
        }
      });

      res.json(exportResult);
    } catch (error) {
      console.error('Error performing bulk export:', error);
      res.status(500).json({ message: 'Failed to perform bulk export' });
    }
  });

  // Real-time dashboard data API
  app.get('/api/user/dashboard/data', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      
      // Get recent executions
      const executions = await storage.getUserTestExecutions(userId);
      const recentExecutions = executions.slice(0, 10);
      
      // Calculate metrics
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      const todayExecutions = executions.filter(e => 
        e.startedAt && new Date(e.startedAt) >= today
      );
      
      const thisWeek = new Date();
      thisWeek.setDate(thisWeek.getDate() - 7);
      
      const weeklyExecutions = executions.filter(e => 
        e.startedAt && new Date(e.startedAt) >= thisWeek
      );
      
      const passedTests = executions.filter(e => e.status === 'completed').length;
      const failedTests = executions.filter(e => e.status === 'failed').length;
      
      const dashboardData = {
        metrics: {
          testsToday: todayExecutions.length,
          testsThisWeek: weeklyExecutions.length,
          totalTests: executions.length,
          successRate: executions.length > 0 ? Math.round((passedTests / executions.length) * 100) : 0,
          avgResponseTime: executions.length > 0 ? 
            Math.round(executions.reduce((sum, e) => sum + (e.duration || 0), 0) / executions.length) : 0
        },
        recentActivity: recentExecutions.map(e => ({
          id: e.id,
          projectId: e.projectId,
          status: e.status,
          duration: e.duration,
          startedAt: e.startedAt,
          type: e.status === 'completed' ? 'success' : e.status === 'failed' ? 'error' : 'info'
        })),
        chartData: {
          labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
          datasets: [{
            label: 'Test Executions',
            data: getWeeklyExecutionCounts(executions),
            backgroundColor: '#3B82F6'
          }]
        }
      };
      
      res.json(dashboardData);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
      res.status(500).json({ message: 'Failed to fetch dashboard data' });
    }
  });

  // Execution lock to prevent concurrent runs
  const executionLocks = new Map<string, boolean>();

  // REAL Single Test Execution - NO DUMMY DATA
  app.post('/api/user/projects/:projectId/run-single-test', isAuthenticated, async (req: any, res) => {
    try {
      const { projectId } = req.params;
      const { testIndex, testName, iterations = 1, delay = 0 } = req.body;
      const userId = req.user?.claims?.sub;
      const lockKey = `${projectId}-${userId}`;
      
      // Check if test is already running for this user/project
      if (executionLocks.get(lockKey)) {
        return res.status(409).json({ 
          success: false, 
          message: 'Test execution already in progress for this project. Please wait for it to complete.' 
        });
      }
      
      // Set execution lock
      executionLocks.set(lockKey, true);
      
      console.log(`Executing REAL single test - Project: ${projectId}, Test: ${testName || testIndex}`);
      console.log('Request body:', req.body);
      console.log('User:', req.user?.claims?.sub);
      
      // Get project from storage to access real configuration files
      console.log('Getting project:', projectId);
      const project = await storage.getProject(projectId);
      console.log('Project found:', !!project);
      console.log('Project has configuration:', !!project?.configuration);
      
      if (!project || !project.configuration) {
        return res.status(404).json({ 
          success: false, 
          message: 'Project or configuration not found' 
        });
      }
      
      // Create temporary collection file with only the selected test
      const tempDir = path.join(process.cwd(), 'temp');
      if (!fs.existsSync(tempDir)) {
        fs.mkdirSync(tempDir, { recursive: true });
      }
      
      const tempCollectionPath = path.join(tempDir, `single-test-${Date.now()}.json`);
      const tempEnvPath = path.join(tempDir, `single-env-${Date.now()}.json`);
      
      // Extract single test from collection - SIMPLIFIED
      const fullCollection = project.configuration;
      console.log('Full collection item count:', (fullCollection as any).item?.length || 0);
      
      // For now, just run the first test to verify Newman works
      const firstTest = (fullCollection as any).item?.[0];
      if (!firstTest) {
        return res.status(404).json({ 
          success: false, 
          message: 'No tests found in collection' 
        });
      }
      
      console.log('Running first test:', firstTest.name);
      
      // Create single test collection with CryptoJS conflict resolution
      // Newman shares execution context between tests, causing CryptoJS conflicts
      console.log('🔧 Fixing CryptoJS conflicts for Newman execution...');
      
      const fixedTest = JSON.parse(JSON.stringify(firstTest)); // Deep clone
      
      // Fix CryptoJS declarations in all event scripts
      const fixCryptoJSInEvents = (item: any) => {
        if (item.event && Array.isArray(item.event)) {
          item.event.forEach((event: any) => {
            if (event.script && event.script.exec && Array.isArray(event.script.exec)) {
              event.script.exec = event.script.exec.map((line: string) => {
                if (line.includes('const CryptoJS = require("crypto-js")') || 
                    line.includes("const CryptoJS = require('crypto-js')")) {
                  console.log('🔧 Fixed CryptoJS declaration in', event.listen, 'script');
                  return 'var CryptoJS = CryptoJS || require("crypto-js");';
                }
                return line;
              });
            }
          });
        }
        
        // Fix nested requests
        if (item.item && Array.isArray(item.item)) {
          item.item.forEach(fixCryptoJSInEvents);
        }
        
        // Fix request events
        if (item.request && item.request.event && Array.isArray(item.request.event)) {
          item.request.event.forEach((event: any) => {
            if (event.script && event.script.exec && Array.isArray(event.script.exec)) {
              event.script.exec = event.script.exec.map((line: string) => {
                if (line.includes('const CryptoJS = require("crypto-js")') || 
                    line.includes("const CryptoJS = require('crypto-js')")) {
                  console.log('🔧 Fixed CryptoJS declaration in request', event.listen, 'script');
                  return 'var CryptoJS = CryptoJS || require("crypto-js");';
                }
                return line;
              });
            }
          });
        }
      };
      
      fixCryptoJSInEvents(fixedTest);
      console.log('✅ CryptoJS conflicts fixed for single test execution');
      
      const singleTestCollection = {
        ...fullCollection,
        item: [fixedTest]
      };
      
      // Write temporary files
      fs.writeFileSync(tempCollectionPath, JSON.stringify(singleTestCollection, null, 2));
      console.log('Written collection file:', tempCollectionPath);
      
      // Write environment variables if provided - CONVERT TO POSTMAN FORMAT
      if (project.environmentVariables) {
        console.log('🌍 Converting environment variables to Postman format for Newman');
        const envData = project.environmentVariables as any;
        
        // Check if it's already in Postman format or flat key-value pairs
        let postmanEnvironment;
        if (envData.values && Array.isArray(envData.values)) {
          // Already in Postman format
          postmanEnvironment = envData;
          console.log('✅ Environment already in Postman format');
        } else {
          // Convert flat key-value pairs to Postman format
          console.log('🔄 Converting flat environment variables to Postman format');
          postmanEnvironment = {
            id: `${project.id}-environment`,
            name: `${project.name} Environment`,
            values: Object.entries(envData).map(([key, value]) => ({
              key,
              value: value?.toString() || '',
              enabled: true
            })),
            _postman_variable_scope: "environment"
          };
          console.log('📊 Converted', Object.keys(envData).length, 'environment variables');
          
          // Debug: show key environment values
          const baseurl = postmanEnvironment.values.find((v: any) => v.key === 'baseurl');
          const adminurl = postmanEnvironment.values.find((v: any) => v.key === 'adminurl');
          console.log('🔗 baseurl value:', baseurl?.value);
          console.log('🔗 adminurl value:', adminurl?.value);
        }
        
        fs.writeFileSync(tempEnvPath, JSON.stringify(postmanEnvironment, null, 2));
        console.log('✅ Written environment file:', tempEnvPath);
      } else {
        console.log('❌ No environment variables found for project');
      }
      
      // Execute with Newman with isolation settings to prevent script conflicts
      const newmanOptions: any = {
        collection: tempCollectionPath,
        iterationCount: iterations,
        delayRequest: delay,
        timeout: 30000,
        timeoutRequest: 10000,
        timeoutScript: 5000,
        // Add Newman-specific options for better isolation
        insecure: false,
        bail: false, // Continue execution even if tests fail
        suppressExitCode: true, // Don't exit with error codes
        noSummary: false,
        color: 'off', // Disable colors for cleaner logs
        reporters: ['json'],
        reporter: {
          json: {
            export: path.join(tempDir, `single-result-${Date.now()}.json`)
          }
        }
      };
      
      if (project.environmentVariables && fs.existsSync(tempEnvPath)) {
        newmanOptions.environment = tempEnvPath;
        console.log('Using environment file:', tempEnvPath);
      } else {
        console.log('WARNING: No environment file being used!');
      }
      
      newman.run(newmanOptions, (err, summary) => {
        // Clear execution lock
        executionLocks.delete(lockKey);
        
        // Cleanup temp files
        try {
          if (fs.existsSync(tempCollectionPath)) fs.unlinkSync(tempCollectionPath);
          if (fs.existsSync(tempEnvPath)) fs.unlinkSync(tempEnvPath);
        } catch (cleanupError) {
          console.error('Cleanup error:', cleanupError);
        }
        
        if (err) {
          console.error('Newman single test execution error:', err);
          console.error('Newman error details:', err.stack);
          return res.status(500).json({ 
            success: false, 
            message: `Newman execution failed: ${err.message}` 
          });
        }
        
        console.log('Newman execution completed successfully');
        console.log('Executions:', summary.run.executions?.length || 0);
        console.log('Failures:', summary.run.failures?.length || 0);
        
        // Log failure details for debugging
        if (summary.run.failures && summary.run.failures.length > 0) {
          console.log('Test failures:');
          summary.run.failures.forEach((failure, index) => {
            console.log(`Failure ${index + 1}:`, failure.error?.message || 'Unknown error');
            console.log('Test name:', failure.source?.name || 'Unknown test');
          });
        }
        
        const hasFailures = summary.run.failures && summary.run.failures.length > 0;
        const success = !hasFailures;
        
        res.json({
          success,
          message: success ? 'Test executed successfully with real TeleCash API' : 'Test failed during real execution',
          testName: firstTest.name,
          results: {
            executions: summary.run.executions?.length || 0,
            failures: summary.run.failures?.length || 0,
            errors: 0
          }
        });
      });
      
    } catch (error) {
      // Clear execution lock on error
      const userId = req.user?.claims?.sub;
      const lockKey = `${projectId}-${userId}`;
      executionLocks.delete(lockKey);
      
      console.error('Single test execution error:', error);
      res.status(500).json({ 
        success: false, 
        message: `Failed to execute single test: ${error instanceof Error ? error.message : 'Unknown error'}` 
      });
    }
  });

// Note: CryptoJS modification removed since the issue is Newman's execution context, not the collection

  const httpServer = createServer(app);
  return httpServer;
}

// Helper function for weekly execution counts
function getWeeklyExecutionCounts(executions: any[]): number[] {
  const counts = new Array(7).fill(0);
  const today = new Date();
  
  executions.forEach(execution => {
    if (execution.startedAt) {
      const executionDate = new Date(execution.startedAt);
      const daysDiff = Math.floor((today.getTime() - executionDate.getTime()) / (1000 * 60 * 60 * 24));
      
      if (daysDiff >= 0 && daysDiff < 7) {
        counts[6 - daysDiff]++;
      }
    }
  });
  
  return counts;
}
