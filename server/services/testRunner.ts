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

      // Use Newman Node.js API with HTML reporter
      const newmanOptions: any = {
        collection: collectionPath,
        reporters: ['htmlextra'],
        reporter: {
          htmlextra: {
            export: path.join(process.cwd(), 'temp', `newman-report-${Date.now()}.html`),
            template: 'dashboard',
            logs: true,
            omitRequestBodies: false,
            omitResponseBodies: false,
            hideRequestBody: [],
            hideResponseBody: [],
            showOnlyFails: false,
            testPaging: true,
            browserTitle: "TestFlow Execution Report",
            title: "Test Execution Results",
            titleSize: 4,
            omitHeaders: false
          }
        }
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

      // Read the generated HTML report
      const reportPath = newmanOptions.reporter.htmlextra.export;
      let htmlReport = '';
      try {
        htmlReport = await fs.readFile(reportPath, 'utf-8');
        console.log('HTML report generated successfully');
      } catch (error) {
        console.error('Failed to read HTML report:', error);
      }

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
}

export const testRunner = new TestRunner();
