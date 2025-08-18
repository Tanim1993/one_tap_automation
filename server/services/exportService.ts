import fs from 'fs/promises';
import path from 'path';
import { Parser } from 'json2csv';
import * as XLSX from 'xlsx';

export interface ExportOptions {
  format: 'json' | 'csv' | 'xml' | 'pdf' | 'html' | 'xlsx';
  includeMetadata?: boolean;
  dateRange?: { start: Date; end: Date };
  filters?: Record<string, any>;
  template?: string;
}

export interface ExportResult {
  fileName: string;
  filePath: string;
  downloadUrl: string;
  fileSize: number;
  mimeType: string;
}

export class ExportService {
  private exportDir = path.join(process.cwd(), 'temp', 'exports');

  constructor() {
    this.ensureExportDir();
  }

  private async ensureExportDir() {
    try {
      await fs.mkdir(this.exportDir, { recursive: true });
    } catch (error) {
      console.error('Failed to create export directory:', error);
    }
  }

  async exportTestResults(
    executionData: any,
    options: ExportOptions
  ): Promise<ExportResult> {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const fileName = `test-results-${timestamp}.${options.format}`;
    const filePath = path.join(this.exportDir, fileName);

    let content: string | Buffer;
    let mimeType: string;

    switch (options.format) {
      case 'json':
        content = await this.generateJSON(executionData, options);
        mimeType = 'application/json';
        break;
      case 'csv':
        content = await this.generateCSV(executionData, options);
        mimeType = 'text/csv';
        break;
      case 'xml':
        content = await this.generateXML(executionData, options);
        mimeType = 'application/xml';
        break;
      case 'html':
        content = await this.generateHTML(executionData, options);
        mimeType = 'text/html';
        break;
      case 'xlsx':
        content = await this.generateExcel(executionData, options);
        mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
        break;
      case 'pdf':
        content = await this.generatePDF(executionData, options);
        mimeType = 'application/pdf';
        break;
      default:
        throw new Error(`Unsupported export format: ${options.format}`);
    }

    await fs.writeFile(filePath, content);
    const stats = await fs.stat(filePath);

    return {
      fileName,
      filePath,
      downloadUrl: `/api/exports/${fileName}`,
      fileSize: stats.size,
      mimeType
    };
  }

  private async generateJSON(data: any, options: ExportOptions): Promise<string> {
    const exportData = {
      metadata: options.includeMetadata ? {
        exportedAt: new Date().toISOString(),
        format: 'json',
        version: '1.0',
        filters: options.filters
      } : undefined,
      results: this.processTestResults(data, options)
    };

    return JSON.stringify(exportData, null, 2);
  }

  private async generateCSV(data: any, options: ExportOptions): Promise<string> {
    const results = this.processTestResults(data, options);
    const flatResults = this.flattenTestResults(results);

    const fields = [
      'testName',
      'status',
      'method',
      'url',
      'statusCode',
      'responseTime',
      'responseSize',
      'errorMessage',
      'executedAt',
      'projectName'
    ];

    const parser = new Parser({ fields });
    return parser.parse(flatResults);
  }

  private async generateXML(data: any, options: ExportOptions): Promise<string> {
    const results = this.processTestResults(data, options);
    
    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
    xml += '<testResults>\n';
    
    if (options.includeMetadata) {
      xml += '  <metadata>\n';
      xml += `    <exportedAt>${new Date().toISOString()}</exportedAt>\n`;
      xml += `    <format>xml</format>\n`;
      xml += `    <version>1.0</version>\n`;
      xml += '  </metadata>\n';
    }
    
    xml += '  <results>\n';
    
    results.forEach((result: any) => {
      xml += '    <testResult>\n';
      xml += `      <name><![CDATA[${result.name || ''}]]></name>\n`;
      xml += `      <status>${result.status || ''}</status>\n`;
      xml += `      <method>${result.method || ''}</method>\n`;
      xml += `      <url><![CDATA[${result.url || ''}]]></url>\n`;
      xml += `      <statusCode>${result.statusCode || ''}</statusCode>\n`;
      xml += `      <responseTime>${result.responseTime || 0}</responseTime>\n`;
      xml += `      <responseSize>${result.responseSize || ''}</responseSize>\n`;
      if (result.error) {
        xml += `      <error><![CDATA[${result.error}]]></error>\n`;
      }
      xml += '    </testResult>\n';
    });
    
    xml += '  </results>\n';
    xml += '</testResults>';
    
    return xml;
  }

  private async generateHTML(data: any, options: ExportOptions): Promise<string> {
    const results = this.processTestResults(data, options);
    const summary = this.generateSummary(results);

    const html = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Test Results Report</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 0; padding: 20px; background-color: #f5f5f5; }
        .container { max-width: 1200px; margin: 0 auto; background: white; padding: 30px; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
        .header { text-align: center; margin-bottom: 30px; padding-bottom: 20px; border-bottom: 2px solid #e9ecef; }
        .title { color: #2c3e50; font-size: 28px; margin-bottom: 10px; }
        .subtitle { color: #7f8c8d; font-size: 16px; }
        .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px; margin-bottom: 30px; }
        .summary-card { background: #f8f9fa; padding: 20px; border-radius: 6px; text-align: center; border-left: 4px solid #3498db; }
        .summary-number { font-size: 24px; font-weight: bold; color: #2c3e50; }
        .summary-label { color: #7f8c8d; font-size: 14px; margin-top: 5px; }
        .results-table { width: 100%; border-collapse: collapse; margin-top: 20px; }
        .results-table th { background: #34495e; color: white; padding: 12px; text-align: left; }
        .results-table td { padding: 12px; border-bottom: 1px solid #e9ecef; }
        .results-table tr:hover { background: #f8f9fa; }
        .status-passed { color: #27ae60; font-weight: bold; }
        .status-failed { color: #e74c3c; font-weight: bold; }
        .status-skipped { color: #f39c12; font-weight: bold; }
        .method-get { background: #e8f5e8; color: #27ae60; padding: 2px 6px; border-radius: 3px; font-size: 12px; }
        .method-post { background: #fff3cd; color: #856404; padding: 2px 6px; border-radius: 3px; font-size: 12px; }
        .method-put { background: #d1ecf1; color: #0c5460; padding: 2px 6px; border-radius: 3px; font-size: 12px; }
        .method-delete { background: #f8d7da; color: #721c24; padding: 2px 6px; border-radius: 3px; font-size: 12px; }
        .footer { text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #e9ecef; color: #7f8c8d; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1 class="title">Test Results Report</h1>
            <p class="subtitle">Generated on ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString()}</p>
        </div>
        
        <div class="summary">
            <div class="summary-card">
                <div class="summary-number">${summary.total}</div>
                <div class="summary-label">Total Tests</div>
            </div>
            <div class="summary-card">
                <div class="summary-number" style="color: #27ae60;">${summary.passed}</div>
                <div class="summary-label">Passed</div>
            </div>
            <div class="summary-card">
                <div class="summary-number" style="color: #e74c3c;">${summary.failed}</div>
                <div class="summary-label">Failed</div>
            </div>
            <div class="summary-card">
                <div class="summary-number" style="color: #f39c12;">${summary.skipped || 0}</div>
                <div class="summary-label">Skipped</div>
            </div>
            <div class="summary-card">
                <div class="summary-number">${summary.successRate}%</div>
                <div class="summary-label">Success Rate</div>
            </div>
            <div class="summary-card">
                <div class="summary-number">${summary.avgResponseTime}ms</div>
                <div class="summary-label">Avg Response Time</div>
            </div>
        </div>
        
        <table class="results-table">
            <thead>
                <tr>
                    <th>Test Name</th>
                    <th>Status</th>
                    <th>Method</th>
                    <th>URL</th>
                    <th>Status Code</th>
                    <th>Response Time</th>
                    <th>Response Size</th>
                    <th>Error</th>
                </tr>
            </thead>
            <tbody>
                ${results.map((result: any) => `
                    <tr>
                        <td>${result.name || 'Unnamed Test'}</td>
                        <td><span class="status-${result.status}">${(result.status || 'unknown').toUpperCase()}</span></td>
                        <td><span class="method-${(result.method || 'get').toLowerCase()}">${result.method || 'GET'}</span></td>
                        <td style="word-break: break-all; max-width: 300px;">${result.url || 'N/A'}</td>
                        <td>${result.statusCode || 'N/A'}</td>
                        <td>${result.responseTime || 0}ms</td>
                        <td>${result.responseSize || 'N/A'}</td>
                        <td style="color: #e74c3c; max-width: 200px; word-break: break-word;">${result.error || ''}</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
        
        <div class="footer">
            <p>Report generated by TestFlow • ${new Date().toISOString()}</p>
        </div>
    </div>
</body>
</html>`;

    return html;
  }

  private async generateExcel(data: any, options: ExportOptions): Promise<Buffer> {
    const results = this.processTestResults(data, options);
    const flatResults = this.flattenTestResults(results);

    const workbook = XLSX.utils.book_new();
    
    // Summary sheet
    const summary = this.generateSummary(results);
    const summaryData = [
      ['Metric', 'Value'],
      ['Total Tests', summary.total],
      ['Passed Tests', summary.passed],
      ['Failed Tests', summary.failed],
      ['Skipped Tests', summary.skipped || 0],
      ['Success Rate', `${summary.successRate}%`],
      ['Average Response Time', `${summary.avgResponseTime}ms`],
      ['Export Date', new Date().toISOString()]
    ];
    const summarySheet = XLSX.utils.aoa_to_sheet(summaryData);
    XLSX.utils.book_append_sheet(workbook, summarySheet, 'Summary');

    // Results sheet
    const resultsSheet = XLSX.utils.json_to_sheet(flatResults);
    XLSX.utils.book_append_sheet(workbook, resultsSheet, 'Test Results');

    return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  }

  private async generatePDF(data: any, options: ExportOptions): Promise<Buffer> {
    // For PDF generation, we'll use the HTML content and convert it
    // In a real implementation, you'd use a library like puppeteer or jsPDF
    const html = await this.generateHTML(data, options);
    
    // Placeholder: In production, use puppeteer to convert HTML to PDF
    // const puppeteer = require('puppeteer');
    // const browser = await puppeteer.launch();
    // const page = await browser.newPage();
    // await page.setContent(html);
    // const pdf = await page.pdf({ format: 'A4' });
    // await browser.close();
    // return pdf;
    
    // For now, return HTML as buffer (you'd implement actual PDF generation)
    return Buffer.from(html, 'utf-8');
  }

  private processTestResults(data: any, options: ExportOptions): any[] {
    let results = [];

    // Handle different result formats
    if (data.results) {
      if (Array.isArray(data.results)) {
        results = data.results;
      } else if (data.results.run && data.results.run.executions) {
        // Newman format
        results = data.results.run.executions.map((exec: any) => ({
          name: exec.item?.name || 'Unnamed Test',
          status: exec.assertions?.some((a: any) => a.error) ? 'failed' : 'passed',
          method: exec.request?.method || 'GET',
          url: exec.request?.url?.raw || exec.request?.url || 'N/A',
          statusCode: exec.response?.code || 0,
          responseTime: exec.response?.responseTime || 0,
          responseSize: exec.response?.responseSize ? `${exec.response.responseSize}B` : 'N/A',
          error: exec.assertions?.find((a: any) => a.error)?.error?.message || null
        }));
      }
    }

    // Apply date range filter
    if (options.dateRange) {
      results = results.filter((result: any) => {
        const resultDate = new Date(result.executedAt || Date.now());
        return resultDate >= options.dateRange!.start && resultDate <= options.dateRange!.end;
      });
    }

    // Apply other filters
    if (options.filters) {
      Object.entries(options.filters).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
          results = results.filter((result: any) => {
            const resultValue = result[key];
            if (typeof value === 'string') {
              return String(resultValue).toLowerCase().includes(value.toLowerCase());
            }
            return resultValue === value;
          });
        }
      });
    }

    return results;
  }

  private flattenTestResults(results: any[]): any[] {
    return results.map(result => ({
      testName: result.name || 'Unnamed Test',
      status: result.status || 'unknown',
      method: result.method || 'GET',
      url: result.url || 'N/A',
      statusCode: result.statusCode || 0,
      responseTime: result.responseTime || 0,
      responseSize: result.responseSize || 'N/A',
      errorMessage: result.error || '',
      executedAt: result.executedAt || new Date().toISOString(),
      projectName: result.projectName || 'Unknown Project'
    }));
  }

  private generateSummary(results: any[]): any {
    const total = results.length;
    const passed = results.filter(r => r.status === 'passed').length;
    const failed = results.filter(r => r.status === 'failed').length;
    const skipped = results.filter(r => r.status === 'skipped').length;
    const successRate = total > 0 ? Math.round((passed / total) * 100) : 0;
    const avgResponseTime = total > 0 
      ? Math.round(results.reduce((sum, r) => sum + (r.responseTime || 0), 0) / total)
      : 0;

    return {
      total,
      passed,
      failed,
      skipped,
      successRate,
      avgResponseTime
    };
  }

  async downloadFile(fileName: string): Promise<{ filePath: string; mimeType: string } | null> {
    const filePath = path.join(this.exportDir, fileName);
    
    try {
      await fs.access(filePath);
      const ext = path.extname(fileName).toLowerCase();
      const mimeTypes: Record<string, string> = {
        '.json': 'application/json',
        '.csv': 'text/csv',
        '.xml': 'application/xml',
        '.html': 'text/html',
        '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        '.pdf': 'application/pdf'
      };
      
      return {
        filePath,
        mimeType: mimeTypes[ext] || 'application/octet-stream'
      };
    } catch {
      return null;
    }
  }

  async cleanupOldExports(maxAgeHours: number = 24): Promise<void> {
    try {
      const files = await fs.readdir(this.exportDir);
      const now = Date.now();
      const maxAge = maxAgeHours * 60 * 60 * 1000;

      for (const file of files) {
        const filePath = path.join(this.exportDir, file);
        const stats = await fs.stat(filePath);
        
        if (now - stats.mtime.getTime() > maxAge) {
          await fs.unlink(filePath);
          console.log(`Cleaned up old export file: ${file}`);
        }
      }
    } catch (error) {
      console.error('Failed to cleanup old exports:', error);
    }
  }
}

export const exportService = new ExportService();