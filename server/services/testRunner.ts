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
    
    const totalTests = stats.requests?.total || 0;
    const failedTests = stats.requests?.failed || 0;
    const passedTests = totalTests - failedTests;
    const duration = result.run?.timings?.completed || 0;

    return `<!DOCTYPE html>
<html>
<head>
    <title>${projectName} Test Report</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; background: #f5f5f5; }
        .container { max-width: 1200px; margin: 0 auto; background: white; padding: 20px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
        .header { text-align: center; margin-bottom: 30px; }
        .stats { display: flex; justify-content: space-around; margin: 20px 0; }
        .stat-card { background: #f8f9fa; padding: 20px; border-radius: 8px; text-align: center; min-width: 120px; }
        .stat-value { font-size: 2em; font-weight: bold; }
        .passed { color: #28a745; }
        .failed { color: #dc3545; }
        .total { color: #007bff; }
        .tests-list { margin-top: 30px; }
        .test-item { border: 1px solid #ddd; margin: 10px 0; border-radius: 4px; }
        .test-header { padding: 15px; background: #f8f9fa; font-weight: bold; cursor: pointer; }
        .test-header.passed { border-left: 4px solid #28a745; }
        .test-header.failed { border-left: 4px solid #dc3545; }
        .test-details { padding: 15px; display: none; border-top: 1px solid #ddd; }
        .method { font-weight: bold; padding: 2px 8px; border-radius: 3px; color: white; font-size: 0.8em; }
        .GET { background: #007bff; }
        .POST { background: #28a745; }
        .PUT { background: #ffc107; }
        .DELETE { background: #dc3545; }
        .response-time { color: #6c757d; font-size: 0.9em; }
    </style>
    <script>
        function toggleTest(id) {
            const details = document.getElementById('details-' + id);
            details.style.display = details.style.display === 'none' ? 'block' : 'none';
        }
    </script>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>${projectName} Test Execution Report</h1>
            <p>Generated on ${new Date().toLocaleString()}</p>
        </div>
        
        <div class="stats">
            <div class="stat-card">
                <div class="stat-value total">${totalTests}</div>
                <div>Total Tests</div>
            </div>
            <div class="stat-card">
                <div class="stat-value passed">${passedTests}</div>
                <div>Passed</div>
            </div>
            <div class="stat-card">
                <div class="stat-value failed">${failedTests}</div>
                <div>Failed</div>
            </div>
            <div class="stat-card">
                <div class="stat-value">${Math.round(duration)}ms</div>
                <div>Duration</div>
            </div>
        </div>

        <div class="tests-list">
            <h2>Test Results (${executions.length} requests)</h2>
            ${executions.map((execution, index) => {
              const request = execution.request || {};
              const response = execution.response || {};
              const assertions = execution.assertions || [];
              const failed = assertions.some(a => a.error);
              const method = request.method || 'GET';
              const url = request.url?.raw || 'Unknown URL';
              const responseTime = response.responseTime || 0;
              
              return `<div class="test-item">
                    <div class="test-header ${failed ? 'failed' : 'passed'}" onclick="toggleTest(${index})">
                        <span class="method ${method}">${method}</span>
                        ${execution.item?.name || 'Test ' + (index + 1)}
                        <span class="response-time">${responseTime}ms</span>
                        ${failed ? '❌' : '✅'}
                    </div>
                    <div id="details-${index}" class="test-details">
                        <p><strong>URL:</strong> ${url}</p>
                        <p><strong>Status:</strong> ${response.code || 'N/A'} ${response.status || ''}</p>
                        <p><strong>Response Time:</strong> ${responseTime}ms</p>
                        ${assertions.length > 0 ? `<h4>Test Results:</h4><ul>${assertions.map(a => `<li style="color: ${a.error ? 'red' : 'green'}">${a.assertion} ${a.error ? '❌ ' + a.error.message : '✅'}</li>`).join('')}</ul>` : ''}
                    </div>
                </div>`;
            }).join('')}
        </div>
    </div>
</body>
</html>`;
  }
}

export const testRunner = new TestRunner();
