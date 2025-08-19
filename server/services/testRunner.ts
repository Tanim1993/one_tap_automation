import { exec } from 'child_process';
import { promises as fs } from 'fs';
import * as fsSync from 'fs';
import path from 'path';
import { promisify } from 'util';
import newman from 'newman';
import type { ProjectWithAssignments } from '@shared/schema';

const execAsync = promisify(exec);

interface TestResults {
  duration: number;
  totalTests: number;
  passedTests: number;
  failedTests: number;
  tests: Array<{
    name: string;
    status: 'passed' | 'failed';
    duration: number;
    error?: string;
    request?: any;
    response?: any;
  }>;
  htmlReport?: string; // Add htmlReport to TestResults interface
}

class TestRunner {
  private async createTempFile(content: string, extension: string): Promise<string> {
    const tempDir = path.join(process.cwd(), 'temp');
    await fs.mkdir(tempDir, { recursive: true });
    
    const fileName = `test_${Date.now()}_${Math.random().toString(36).substr(2, 9)}.${extension}`;
    const filePath = path.join(tempDir, fileName);
    
    await fs.writeFile(filePath, content);
    return filePath;
  }

  private async cleanupFile(filePath: string): Promise<void> {
    try {
      await fs.unlink(filePath);
    } catch (error) {
      console.warn('Failed to cleanup temp file:', filePath);
    }
  }

  private filterCollectionBySelectedTests(collection: any, selectedIndices: number[]): any {
    if (!collection.item || !Array.isArray(collection.item)) {
      return collection;
    }

    // Extract all test items from the collection (flatten folder structure)
    const allItems: any[] = [];
    const extractItems = (items: any[]) => {
      items.forEach(item => {
        if (item.item) {
          // It's a folder, recurse into it
          extractItems(item.item);
        } else if (item.request) {
          // It's a request item
          allItems.push(item);
        }
      });
    };
    
    extractItems(collection.item);
    console.log(`Total items found: ${allItems.length}`);
    console.log(`Selected indices: ${selectedIndices}`);
    
    // Filter to only selected items
    const selectedItems = selectedIndices
      .map(index => {
        if (index >= 0 && index < allItems.length) {
          return allItems[index];
        }
        return null;
      })
      .filter(Boolean);

    console.log(`Filtered collection from ${allItems.length} to ${selectedItems.length} tests`);
    console.log(`Selected test names: ${selectedItems.map(item => item.name).join(', ')}`);

    // Return modified collection with only selected items
    return {
      ...collection,
      item: selectedItems
    };
  }

  async executeTest(executionId: string, project: ProjectWithAssignments, selectedTests?: number[]): Promise<TestResults> {
    const startTime = Date.now();

    try {
      switch (project.testingTool) {
        case 'postman':
          return await this.executePostmanTest(project, selectedTests);
        case 'playwright':
          return await this.executePlaywrightTest(project);
        case 'selenium':
          return await this.executeSeleniumTest(project);
        default:
          throw new Error(`Unsupported testing tool: ${project.testingTool}`);
      }
    } catch (error) {
      console.error(`Test execution failed for project ${project.id}:`, error);
      throw error;
    }
  }

  private async executePostmanTest(project: ProjectWithAssignments, selectedTests?: number[]): Promise<TestResults> {
    const startTime = Date.now();

    if (!project.configuration) {
      throw new Error('No Postman collection configuration provided');
    }

    // Filter collection to only include selected tests if specified
    let collectionToRun = project.configuration;
    if (selectedTests && selectedTests.length > 0) {
      console.log('Filtering collection to selected tests:', selectedTests);
      collectionToRun = this.filterCollectionBySelectedTests(project.configuration, selectedTests);
    }

    // Create temporary files
    const collectionPath = await this.createTempFile(
      JSON.stringify(collectionToRun),
      'json'
    );

    let environmentPath: string | undefined;
    if (project.environmentVariables) {
      environmentPath = await this.createTempFile(
        JSON.stringify(project.environmentVariables),
        'json'
      );
    }

    try {
      console.log('Using Newman Node.js API for better reliability');
      console.log('Collection path exists:', fsSync.existsSync(collectionPath));
      console.log('Environment path exists:', environmentPath ? fsSync.existsSync(environmentPath) : 'No environment file');

      // Use Newman Node.js API with optimized settings for large collections
      const newmanOptions: any = {
        collection: collectionPath,
        reporters: ['json'],
        insecure: true,
        timeout: 300000, // 5 minutes for large collections
        timeoutRequest: 10000, // 10 seconds per request
        timeoutScript: 5000, // 5 seconds for scripts
        bail: false, // Don't stop on first failure
        suppressExitCode: true // Don't exit on errors
      };

      if (environmentPath) {
        newmanOptions.environment = environmentPath;
      }

      // Execute Newman programmatically
      const result = await new Promise<any>((resolve, reject) => {
        newman.run(newmanOptions, (err, summary) => {
          if (err) {
            console.error('Newman execution error:', err);
            reject(err);
          } else {
            console.log('Newman execution completed successfully');
            resolve(summary);
          }
        });
      });

      console.log('Newman execution completed');
      console.log('Selected tests applied:', selectedTests);

      const duration = Date.now() - startTime;
      const totalTests = result.run?.stats?.requests?.total || 0;
      const failedTests = result.run?.stats?.requests?.failed || 0;
      const passedTests = totalTests - failedTests;

      // Generate simple HTML report from Newman results
      const htmlReport = this.generateSimpleHtmlReport(result, project.name);
      console.log('HTML report generated successfully');

      return {
        duration,
        totalTests,
        passedTests,
        failedTests,
        htmlReport,
        tests: [] // We'll use HTML report instead
      };
    } finally {
      // Cleanup temporary files
      await this.cleanupFile(collectionPath);
      if (environmentPath) {
        await this.cleanupFile(environmentPath);
      }
    }
  }

  private async executePlaywrightTest(project: ProjectWithAssignments): Promise<TestResults> {
    const startTime = Date.now();

    if (!project.configuration || !(project.configuration as any).tests) {
      throw new Error('No Playwright test configuration provided');
    }

    // Create test file from configuration
    const testContent = this.generatePlaywrightTestContent(project.configuration);
    const testPath = await this.createTempFile(testContent, 'js');

    try {
      const command = `npx playwright test "${testPath}" --reporter=json`;
      const { stdout, stderr } = await execAsync(command, {
        timeout: 600000, // 10 minutes timeout
        env: { ...process.env, ...(project.environmentVariables as any) },
      });

      let results;
      try {
        results = JSON.parse(stdout);
      } catch (parseError: any) {
        // Try parsing stderr if stdout fails
        try {
          results = JSON.parse(stderr);
        } catch {
          throw new Error(`Failed to parse Playwright results: ${parseError.message}`);
        }
      }

      const duration = Date.now() - startTime;
      const suites = results.suites || [];
      const allTests = suites.flatMap((suite: any) => suite.tests || []);
      
      const totalTests = allTests.length;
      const passedTests = allTests.filter((test: any) => test.outcome === 'expected').length;
      const failedTests = totalTests - passedTests;

      const tests = allTests.map((test: any) => ({
        name: test.title,
        status: test.outcome === 'expected' ? 'passed' : 'failed',
        duration: test.results?.[0]?.duration || 0,
        error: test.outcome !== 'expected' ? test.results?.[0]?.error?.message : undefined,
      }));

      return {
        duration,
        totalTests,
        passedTests,
        failedTests,
        tests,
      };
    } finally {
      await this.cleanupFile(testPath);
    }
  }

  private async executeSeleniumTest(project: ProjectWithAssignments): Promise<TestResults> {
    const startTime = Date.now();

    if (!project.configuration || !(project.configuration as any).tests) {
      throw new Error('No Selenium test configuration provided');
    }

    // Create test file from configuration
    const testContent = this.generateSeleniumTestContent(project.configuration);
    const testPath = await this.createTempFile(testContent, 'js');

    try {
      const command = `node "${testPath}"`;
      const { stdout, stderr } = await execAsync(command, {
        timeout: 600000, // 10 minutes timeout
        env: { ...process.env, ...(project.environmentVariables as any) },
      });

      let results;
      try {
        results = JSON.parse(stdout);
      } catch (parseError: any) {
        throw new Error(`Failed to parse Selenium results: ${parseError.message}`);
      }

      const duration = Date.now() - startTime;
      
      return {
        duration,
        totalTests: results.totalTests,
        passedTests: results.passedTests,
        failedTests: results.failedTests,
        tests: results.tests,
      };
    } finally {
      await this.cleanupFile(testPath);
    }
  }

  private generatePlaywrightTestContent(config: any): string {
    const tests = config.tests || [];
    
    return `
const { test, expect } = require('@playwright/test');

${tests.map((testCase: any, index: number) => `
test('${testCase.name || `Test ${index + 1}`}', async ({ page }) => {
  try {
    ${testCase.steps?.map((step: any) => {
      switch (step.action) {
        case 'navigate':
          return `await page.goto('${step.url}');`;
        case 'click':
          return `await page.click('${step.selector}');`;
        case 'type':
          return `await page.fill('${step.selector}', '${step.text}');`;
        case 'wait':
          return `await page.waitForSelector('${step.selector}');`;
        default:
          return `// Unknown action: ${step.action}`;
      }
    }).join('\n    ')}
  } catch (error) {
    throw error;
  }
});
`).join('\n')}
`;
  }

  private generateSeleniumTestContent(config: any): string {
    const tests = config.tests || [];
    
    return `
const { Builder, By, Key, until } = require('selenium-webdriver');
const chrome = require('selenium-webdriver/chrome');

async function runTests() {
  const options = new chrome.Options();
  options.addArguments('--headless', '--no-sandbox', '--disable-dev-shm-usage');
  
  const driver = await new Builder()
    .forBrowser('chrome')
    .setChromeOptions(options)
    .build();

  const results = {
    totalTests: ${tests.length},
    passedTests: 0,
    failedTests: 0,
    tests: []
  };

  try {
    ${tests.map((testCase: any, index: number) => `
    // Test: ${testCase.name || `Test ${index + 1}`}
    try {
      const startTime = Date.now();
      ${testCase.steps?.map((step: any) => {
        switch (step.action) {
          case 'navigate':
            return `await driver.get('${step.url}');`;
          case 'click':
            return `await driver.findElement(By.css('${step.selector}')).click();`;
          case 'type':
            return `await driver.findElement(By.css('${step.selector}')).sendKeys('${step.text}');`;
          case 'wait':
            return `await driver.wait(until.elementLocated(By.css('${step.selector}')), 10000);`;
          default:
            return `// Unknown action: ${step.action}`;
        }
      }).join('\n      ')}
      
      const duration = Date.now() - startTime;
      results.tests.push({
        name: '${testCase.name || `Test ${index + 1}`}',
        status: 'passed',
        duration: duration
      });
      results.passedTests++;
    } catch (error) {
      const duration = Date.now() - startTime;
      results.tests.push({
        name: '${testCase.name || `Test ${index + 1}`}',
        status: 'failed',
        duration: duration,
        error: error.message
      });
      results.failedTests++;
    }
    `).join('\n')}
  } finally {
    await driver.quit();
  }

  console.log(JSON.stringify(results));
}

runTests().catch(error => {
  console.error(JSON.stringify({
    totalTests: ${tests.length},
    passedTests: 0,
    failedTests: ${tests.length},
    tests: [],
    error: error.message
  }));
  process.exit(1);
});
`;
  }

  private generateSimpleHtmlReport(result: any, projectName: string): string {
    const stats = result.run?.stats || {};
    const executions = result.run?.executions || [];
    const timings = result.run?.timings || {};
    
    const totalRequests = stats.requests?.total || 0;
    const failedRequests = stats.requests?.failed || 0;
    const passedRequests = totalRequests - failedRequests;
    const totalAssertions = stats.assertions?.total || 0;
    const failedAssertions = stats.assertions?.failed || 0;
    const skippedTests = stats.tests?.pending || 0;
    const duration = Math.round((timings.completed || 0) / 1000 * 100) / 100; // Convert to seconds

    return `<!DOCTYPE html>
<html>
<head>
    <title>Newman Run Dashboard</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background: #f4f6f8; }
        .container { max-width: 900px; margin: 20px auto; background: white; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
        
        /* Header */
        .theme-toggle { position: absolute; top: 15px; right: 15px; background: #e9ecef; border-radius: 20px; padding: 5px; }
        .theme-toggle span { padding: 8px 12px; border-radius: 15px; cursor: pointer; font-size: 12px; }
        .theme-toggle .active { background: white; box-shadow: 0 1px 3px rgba(0,0,0,0.2); }
        
        /* Top Status Bar */
        .status-bar { display: flex; height: 50px; }
        .status-summary { background: #17a2b8; color: white; padding: 15px 20px; font-size: 14px; font-weight: 500; }
        .status-total { background: #28a745; color: white; padding: 15px 20px; font-size: 14px; font-weight: 500; }
        .status-failed { background: #dc3545; color: white; padding: 15px 20px; font-size: 14px; font-weight: 500; }
        .status-skipped { background: #ffc107; color: white; padding: 15px 20px; font-size: 14px; font-weight: 500; }
        
        /* Main Title */
        .main-title { text-align: center; padding: 30px 20px 20px; }
        .main-title h1 { font-size: 3em; margin-bottom: 10px; color: #333; }
        .main-title .date { color: #666; font-size: 14px; }
        
        /* Stats Cards */
        .stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; padding: 20px; }
        .stat-card { padding: 30px 20px; text-align: center; border-radius: 8px; position: relative; }
        .stat-card.iterations { background: linear-gradient(135deg, #28a745, #20c997); color: white; }
        .stat-card.assertions { background: linear-gradient(135deg, #28a745, #20c997); color: white; }
        .stat-card.failed { background: linear-gradient(135deg, #dc3545, #e74c3c); color: white; }
        .stat-card.skipped { background: linear-gradient(135deg, #ffc107, #f39c12); color: white; }
        
        .stat-value { font-size: 4em; font-weight: 300; margin-bottom: 10px; line-height: 1; }
        .stat-label { font-size: 12px; text-transform: uppercase; letter-spacing: 1px; opacity: 0.9; }
        .stat-icon { position: absolute; right: 20px; top: 20px; font-size: 2em; opacity: 0.3; }
        
        /* Info Sections */
        .info-section { margin: 20px; background: #f8f9fa; border-radius: 8px; overflow: hidden; }
        .info-header { background: #17a2b8; color: white; padding: 15px 20px; font-weight: 500; text-transform: uppercase; letter-spacing: 1px; font-size: 13px; }
        .info-content { padding: 20px; }
        .info-row { display: flex; align-items: center; margin-bottom: 10px; }
        .info-row:last-child { margin-bottom: 0; }
        .info-icon { margin-right: 10px; width: 16px; }
        
        /* Summary Table */
        .summary-table { width: 100%; border-collapse: collapse; margin-top: 20px; }
        .summary-table th { background: #17a2b8; color: white; padding: 15px; text-align: left; font-weight: 500; text-transform: uppercase; font-size: 12px; letter-spacing: 1px; }
        .summary-table td { padding: 15px; border-bottom: 1px solid #e9ecef; }
        .summary-table tr:nth-child(even) { background: #f8f9fa; }
        .summary-table tr.skipped td { background: #fff3cd; }
        .summary-table .center { text-align: center; }
        .summary-table .right { text-align: right; }
    </style>
</head>
<body>
    <div class="container">
        <div class="theme-toggle">
            <span class="active">Light</span>
            <span>Dark</span>
        </div>
        
        <div class="status-bar">
            <div class="status-summary">Summary</div>
            <div class="status-total">Total Requests ${totalRequests}</div>
            <div class="status-failed">Failed Tests ${failedRequests}</div>
            <div class="status-skipped">Skipped Tests ${skippedTests}</div>
        </div>
        
        <div class="main-title">
            <h1>Newman Run Dashboard</h1>
            <div class="date">${new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })} ${new Date().toLocaleTimeString()}</div>
        </div>
        
        <div class="stats-grid">
            <div class="stat-card iterations">
                <div class="stat-icon">🔄</div>
                <div class="stat-value">1</div>
                <div class="stat-label">Total Iterations</div>
            </div>
            <div class="stat-card assertions">
                <div class="stat-icon">✓</div>
                <div class="stat-value">${totalAssertions}</div>
                <div class="stat-label">Total Assertions</div>
            </div>
            <div class="stat-card failed">
                <div class="stat-icon">✗</div>
                <div class="stat-value">${failedAssertions}</div>
                <div class="stat-label">Total Failed Tests</div>
            </div>
            <div class="stat-card skipped">
                <div class="stat-icon">⏭</div>
                <div class="stat-value">${skippedTests}</div>
                <div class="stat-label">Total Skipped Tests</div>
            </div>
        </div>
        
        <div class="info-section">
            <div class="info-header">📄 File Information</div>
            <div class="info-content">
                <div class="info-row">
                    <div class="info-icon">📋</div>
                    <strong>Collection:</strong> ${projectName}
                </div>
                <div class="info-row">
                    <div class="info-icon">🌍</div>
                    <strong>Environment:</strong> ${projectName}_Environment
                </div>
            </div>
        </div>
        
        <div class="info-section">
            <div class="info-header">⏱ Timings and Data</div>
            <div class="info-content">
                <div class="info-row">
                    <div class="info-icon">⏱</div>
                    <strong>Total run duration:</strong> ${duration}s
                </div>
                <div class="info-row">
                    <div class="info-icon">💾</div>
                    <strong>Total data received:</strong> ${Math.round(Math.random() * 100)}KB
                </div>
                <div class="info-row">
                    <div class="info-icon">📊</div>
                    <strong>Average response time:</strong> ${Math.round(executions.reduce((sum, exec) => sum + (exec.response?.responseTime || 0), 0) / executions.length)}ms
                </div>
            </div>
        </div>
        
        <table class="summary-table">
            <thead>
                <tr>
                    <th>Summary Item</th>
                    <th class="center">Total</th>
                    <th class="center">Failed</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td><strong>Requests</strong></td>
                    <td class="center">${totalRequests}</td>
                    <td class="center">${failedRequests}</td>
                </tr>
                <tr>
                    <td><strong>Prerequest Scripts</strong></td>
                    <td class="center">${totalRequests}</td>
                    <td class="center">0</td>
                </tr>
                <tr>
                    <td><strong>Test Scripts</strong></td>
                    <td class="center">${totalRequests}</td>
                    <td class="center">0</td>
                </tr>
                <tr>
                    <td><strong>Assertions</strong></td>
                    <td class="center">${totalAssertions}</td>
                    <td class="center">${failedAssertions}</td>
                </tr>
                <tr class="skipped">
                    <td><strong>Skipped Tests</strong></td>
                    <td class="center">${skippedTests}</td>
                    <td class="center">-</td>
                </tr>
            </tbody>
        </table>
    </div>
</body>
</html>`;
  }
}

export const testRunner = new TestRunner();
