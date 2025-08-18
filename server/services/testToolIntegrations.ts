import { exec } from 'child_process';
import { promisify } from 'util';
import fs from 'fs/promises';
import path from 'path';

const execAsync = promisify(exec);

export interface TestToolConfig {
  name: string;
  command: string;
  fileExtensions: string[];
  configTemplate: any;
  resultParser: (output: string) => any;
}

export interface TestResult {
  name: string;
  status: 'passed' | 'failed' | 'skipped';
  duration: number;
  error?: string;
  details?: any;
}

export class TestToolIntegrationService {
  private toolConfigs: Map<string, TestToolConfig> = new Map();

  constructor() {
    this.initializeToolConfigs();
  }

  private initializeToolConfigs() {
    // Newman (Postman) - Already exists
    this.toolConfigs.set('postman', {
      name: 'Newman (Postman)',
      command: 'newman run',
      fileExtensions: ['.json'],
      configTemplate: {
        collection: '',
        environment: '',
        reporters: ['json'],
        bail: false,
        timeout: 30000
      },
      resultParser: this.parseNewmanResults
    });

    // Playwright
    this.toolConfigs.set('playwright', {
      name: 'Playwright',
      command: 'npx playwright test',
      fileExtensions: ['.spec.ts', '.spec.js', '.test.ts', '.test.js'],
      configTemplate: {
        testDir: './tests',
        timeout: 30000,
        use: {
          screenshot: 'only-on-failure',
          video: 'retain-on-failure'
        },
        projects: [
          { name: 'chromium', use: { ...this.getPlaywrightDevice('Desktop Chrome') } },
          { name: 'firefox', use: { ...this.getPlaywrightDevice('Desktop Firefox') } },
          { name: 'webkit', use: { ...this.getPlaywrightDevice('Desktop Safari') } }
        ]
      },
      resultParser: this.parsePlaywrightResults
    });

    // Selenium
    this.toolConfigs.set('selenium', {
      name: 'Selenium WebDriver',
      command: 'npm test',
      fileExtensions: ['.test.js', '.spec.js'],
      configTemplate: {
        browsers: ['chrome', 'firefox'],
        timeout: 30000,
        baseUrl: 'http://localhost:3000',
        gridUrl: null,
        capabilities: {
          chrome: {
            browserName: 'chrome',
            'goog:chromeOptions': {
              args: ['--headless', '--no-sandbox', '--disable-dev-shm-usage']
            }
          },
          firefox: {
            browserName: 'firefox',
            'moz:firefoxOptions': {
              args: ['-headless']
            }
          }
        }
      },
      resultParser: this.parseSeleniumResults
    });

    // Cypress
    this.toolConfigs.set('cypress', {
      name: 'Cypress',
      command: 'npx cypress run',
      fileExtensions: ['.cy.ts', '.cy.js'],
      configTemplate: {
        e2e: {
          baseUrl: 'http://localhost:3000',
          viewportWidth: 1280,
          viewportHeight: 720,
          video: true,
          screenshotOnRunFailure: true
        },
        component: {
          devServer: {
            framework: 'react',
            bundler: 'vite'
          }
        }
      },
      resultParser: this.parseCypressResults
    });

    // Jest
    this.toolConfigs.set('jest', {
      name: 'Jest',
      command: 'npm test',
      fileExtensions: ['.test.js', '.test.ts', '.spec.js', '.spec.ts'],
      configTemplate: {
        testEnvironment: 'jsdom',
        setupFilesAfterEnv: ['<rootDir>/src/setupTests.ts'],
        moduleNameMapping: {
          '^@/(.*)$': '<rootDir>/src/$1'
        },
        collectCoverageFrom: [
          'src/**/*.{js,ts,tsx}',
          '!src/**/*.d.ts'
        ]
      },
      resultParser: this.parseJestResults
    });

    // K6 (Load Testing)
    this.toolConfigs.set('k6', {
      name: 'K6 Load Testing',
      command: 'k6 run',
      fileExtensions: ['.js'],
      configTemplate: {
        stages: [
          { duration: '30s', target: 10 },
          { duration: '1m', target: 50 },
          { duration: '30s', target: 0 }
        ],
        thresholds: {
          http_req_duration: ['p(95)<500'],
          http_req_failed: ['rate<0.1']
        }
      },
      resultParser: this.parseK6Results
    });
  }

  async executeTest(tool: string, config: any, files: string[]): Promise<TestResult[]> {
    const toolConfig = this.toolConfigs.get(tool);
    if (!toolConfig) {
      throw new Error(`Unsupported test tool: ${tool}`);
    }

    const tempDir = await this.createTempDirectory();
    
    try {
      // Write configuration and test files
      await this.writeTestFiles(tempDir, config, files, toolConfig);
      
      // Execute the test command
      const command = this.buildCommand(toolConfig, tempDir, config);
      const { stdout, stderr } = await execAsync(command, { 
        cwd: tempDir,
        timeout: 300000 // 5 minutes
      });
      
      // Parse results
      const results = toolConfig.resultParser(stdout + stderr);
      return results;
      
    } catch (error) {
      return [{
        name: 'Test Execution',
        status: 'failed',
        duration: 0,
        error: error instanceof Error ? error.message : 'Unknown error'
      }];
    } finally {
      // Cleanup temp directory
      await this.cleanupTempDirectory(tempDir);
    }
  }

  getAvailableTools(): string[] {
    return Array.from(this.toolConfigs.keys());
  }

  getToolConfig(tool: string): TestToolConfig | undefined {
    return this.toolConfigs.get(tool);
  }

  private async createTempDirectory(): Promise<string> {
    const tempDir = path.join(process.cwd(), 'temp', `test-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`);
    await fs.mkdir(tempDir, { recursive: true });
    return tempDir;
  }

  private async writeTestFiles(tempDir: string, config: any, files: string[], toolConfig: TestToolConfig): Promise<void> {
    // Write configuration file
    const configPath = path.join(tempDir, this.getConfigFileName(toolConfig.name));
    await fs.writeFile(configPath, JSON.stringify(config, null, 2));

    // Write test files
    for (const file of files) {
      const fileName = this.generateFileName(toolConfig.fileExtensions[0]);
      const filePath = path.join(tempDir, fileName);
      await fs.writeFile(filePath, file);
    }
  }

  private buildCommand(toolConfig: TestToolConfig, tempDir: string, config: any): string {
    switch (toolConfig.name) {
      case 'Newman (Postman)':
        return `${toolConfig.command} collection.json -e environment.json --reporters json`;
      case 'Playwright':
        return `${toolConfig.command} --reporter=json`;
      case 'Cypress':
        return `${toolConfig.command} --reporter json`;
      case 'Jest':
        return `${toolConfig.command} --json --coverage`;
      case 'K6 Load Testing':
        return `${toolConfig.command} script.js --out json=results.json`;
      default:
        return `${toolConfig.command} --json`;
    }
  }

  private async cleanupTempDirectory(tempDir: string): Promise<void> {
    try {
      await fs.rm(tempDir, { recursive: true, force: true });
    } catch (error) {
      console.error('Failed to cleanup temp directory:', error);
    }
  }

  private getConfigFileName(toolName: string): string {
    switch (toolName) {
      case 'Newman (Postman)': return 'collection.json';
      case 'Playwright': return 'playwright.config.js';
      case 'Cypress': return 'cypress.config.js';
      case 'Jest': return 'jest.config.js';
      case 'K6 Load Testing': return 'k6.config.js';
      default: return 'config.json';
    }
  }

  private generateFileName(extension: string): string {
    return `test-${Date.now()}${extension}`;
  }

  private getPlaywrightDevice(deviceName: string) {
    const devices = {
      'Desktop Chrome': { browserName: 'chromium' },
      'Desktop Firefox': { browserName: 'firefox' },
      'Desktop Safari': { browserName: 'webkit' },
      'Mobile Chrome': { browserName: 'chromium', isMobile: true },
      'Mobile Safari': { browserName: 'webkit', isMobile: true }
    };
    return devices[deviceName] || devices['Desktop Chrome'];
  }

  // Result parsers for different tools
  private parseNewmanResults(output: string): TestResult[] {
    try {
      const result = JSON.parse(output);
      if (result.run && result.run.executions) {
        return result.run.executions.map((exec: any, index: number) => ({
          name: exec.item?.name || `Request ${index + 1}`,
          status: exec.assertions?.some((a: any) => a.error) ? 'failed' : 'passed',
          duration: exec.response?.responseTime || 0,
          error: exec.assertions?.find((a: any) => a.error)?.error?.message,
          details: {
            method: exec.request?.method,
            url: exec.request?.url,
            statusCode: exec.response?.code,
            responseSize: exec.response?.responseSize
          }
        }));
      }
    } catch (error) {
      console.error('Failed to parse Newman results:', error);
    }
    return [];
  }

  private parsePlaywrightResults(output: string): TestResult[] {
    try {
      const result = JSON.parse(output);
      if (result.suites) {
        const tests: TestResult[] = [];
        result.suites.forEach((suite: any) => {
          suite.specs?.forEach((spec: any) => {
            spec.tests?.forEach((test: any) => {
              tests.push({
                name: test.title,
                status: test.outcome,
                duration: test.results?.[0]?.duration || 0,
                error: test.results?.[0]?.error?.message,
                details: {
                  project: test.projectName,
                  file: spec.file,
                  line: spec.line
                }
              });
            });
          });
        });
        return tests;
      }
    } catch (error) {
      console.error('Failed to parse Playwright results:', error);
    }
    return [];
  }

  private parseSeleniumResults(output: string): TestResult[] {
    // Parse Selenium/WebDriver test results
    // Implementation depends on the specific test runner used
    return this.parseGenericTestResults(output, 'Selenium');
  }

  private parseCypressResults(output: string): TestResult[] {
    try {
      const result = JSON.parse(output);
      if (result.runs) {
        const tests: TestResult[] = [];
        result.runs.forEach((run: any) => {
          run.tests?.forEach((test: any) => {
            tests.push({
              name: test.title.join(' '),
              status: test.state,
              duration: test.duration || 0,
              error: test.err?.message,
              details: {
                file: run.spec.relative,
                screenshots: test.screenshots,
                video: run.video
              }
            });
          });
        });
        return tests;
      }
    } catch (error) {
      console.error('Failed to parse Cypress results:', error);
    }
    return [];
  }

  private parseJestResults(output: string): TestResult[] {
    try {
      const result = JSON.parse(output);
      if (result.testResults) {
        const tests: TestResult[] = [];
        result.testResults.forEach((testFile: any) => {
          testFile.assertionResults?.forEach((test: any) => {
            tests.push({
              name: test.fullName,
              status: test.status,
              duration: test.duration || 0,
              error: test.failureMessages?.[0],
              details: {
                file: testFile.name,
                coverage: result.coverageMap
              }
            });
          });
        });
        return tests;
      }
    } catch (error) {
      console.error('Failed to parse Jest results:', error);
    }
    return [];
  }

  private parseK6Results(output: string): TestResult[] {
    try {
      const lines = output.split('\n').filter(line => line.trim());
      const jsonResults = lines.filter(line => line.startsWith('{')).map(line => JSON.parse(line));
      
      const metrics = jsonResults.filter(r => r.type === 'Metric');
      const summary = jsonResults.find(r => r.type === 'Summary');
      
      return [{
        name: 'Load Test',
        status: summary?.root_group?.checks?.passes > 0 ? 'passed' : 'failed',
        duration: summary?.state?.testRunDurationMs || 0,
        details: {
          metrics: metrics,
          summary: summary,
          vus: summary?.metrics?.vus?.value,
          iterations: summary?.metrics?.iterations?.value
        }
      }];
    } catch (error) {
      console.error('Failed to parse K6 results:', error);
    }
    return [];
  }

  private parseGenericTestResults(output: string, toolName: string): TestResult[] {
    // Generic parser for unknown test formats
    const lines = output.split('\n');
    const testPattern = /^(PASS|FAIL|SKIP)\s+(.+?)(?:\s+\((\d+)ms\))?/;
    const tests: TestResult[] = [];

    lines.forEach(line => {
      const match = line.match(testPattern);
      if (match) {
        tests.push({
          name: match[2],
          status: match[1].toLowerCase() as 'passed' | 'failed' | 'skipped',
          duration: parseInt(match[3] || '0'),
          details: { tool: toolName, rawOutput: line }
        });
      }
    });

    return tests.length > 0 ? tests : [{
      name: `${toolName} Test`,
      status: output.includes('FAIL') || output.includes('Error') ? 'failed' : 'passed',
      duration: 0,
      details: { rawOutput: output }
    }];
  }
}

export const testToolIntegrationService = new TestToolIntegrationService();