import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

interface BusinessModeViewProps {
  results: any[];
  stats: {
    total: number;
    passed: number;
    failed: number;
    duration: number;
    avgResponseTime: number;
  };
}

export function BusinessModeView({ results, stats }: BusinessModeViewProps) {
  // Extract PM test results from the execution data
  const extractPmTests = (results: any[]) => {
    const pmTests: Array<{
      testName: string;
      result: 'passed' | 'failed';
      status: string;
      message?: string;
    }> = [];

    results.forEach((result: any) => {
      if (result.assertions && Array.isArray(result.assertions)) {
        result.assertions.forEach((assertion: any) => {
          pmTests.push({
            testName: assertion.assertion || 'Unnamed Test',
            result: assertion.error ? 'failed' : 'passed',
            status: assertion.error ? 'Failed' : 'Passed',
            message: assertion.error?.message
          });
        });
      }
      
      // Handle pm.test results if they exist in a different format
      if (result.pmTests) {
        result.pmTests.forEach((test: any) => {
          pmTests.push({
            testName: test.name,
            result: test.passed ? 'passed' : 'failed',
            status: test.passed ? 'Passed' : 'Failed',
            message: test.error
          });
        });
      }
    });

    return pmTests;
  };

  const pmTests = extractPmTests(results);
  const successRate = stats.total > 0 ? Math.round((stats.passed / stats.total) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Summary Overview */}
      <Card className="border-2 border-green-100 bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-950 dark:to-emerald-950">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2 text-green-800 dark:text-green-200">
            <i className="fas fa-chart-line"></i>
            <span>Test Results Summary</span>
          </CardTitle>
          <CardDescription className="text-green-700 dark:text-green-300">
            Business-friendly overview of your test execution
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center">
              <div className="text-2xl font-bold text-green-600">{stats.total}</div>
              <div className="text-sm text-gray-600">Total Tests</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-green-500">{stats.passed}</div>
              <div className="text-sm text-gray-600">Passed</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-red-500">{stats.failed}</div>
              <div className="text-sm text-gray-600">Failed</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-blue-600">{successRate}%</div>
              <div className="text-sm text-gray-600">Success Rate</div>
            </div>
          </div>
          
          <div className="mt-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium">Overall Progress</span>
              <span className="text-sm text-gray-600">{stats.passed} of {stats.total} tests passed</span>
            </div>
            <Progress value={successRate} className="h-3" />
          </div>
        </CardContent>
      </Card>

      {/* PM Test Results */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <i className="fas fa-list-check text-blue-600"></i>
            <span>Test Results</span>
          </CardTitle>
          <CardDescription>
            Individual test outcomes with clear pass/fail status
          </CardDescription>
        </CardHeader>
        <CardContent>
          {pmTests.length > 0 ? (
            <div className="space-y-3">
              {pmTests.map((test, index) => (
                <div 
                  key={index}
                  className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                  data-testid={`business-test-${index}`}
                >
                  <div className="flex items-center space-x-3 flex-1">
                    <div className={`w-4 h-4 rounded-full flex items-center justify-center ${
                      test.result === 'passed' 
                        ? 'bg-green-500' 
                        : 'bg-red-500'
                    }`}>
                      <i className={`fas ${test.result === 'passed' ? 'fa-check' : 'fa-times'} text-white text-xs`}></i>
                    </div>
                    
                    <div className="flex-1">
                      <div className="font-medium text-gray-900 dark:text-white">
                        {test.testName}
                      </div>
                      {test.message && (
                        <div className="text-sm text-red-600 mt-1">
                          {test.message}
                        </div>
                      )}
                    </div>
                  </div>
                  
                  <Badge 
                    variant={test.result === 'passed' ? 'default' : 'destructive'}
                    className={`${
                      test.result === 'passed' 
                        ? 'bg-green-500 hover:bg-green-600' 
                        : 'bg-red-500 hover:bg-red-600'
                    } text-white`}
                  >
                    {test.status}
                  </Badge>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <i className="fas fa-info-circle text-blue-500 text-3xl mb-3"></i>
              <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                No PM Tests Found
              </h3>
              <p className="text-gray-600 dark:text-gray-300">
                This execution doesn't contain any pm.test() assertions. 
                PM tests are typically used in Postman collections to validate API responses.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <Card className="bg-blue-50 dark:bg-blue-950 border-blue-200 dark:border-blue-800">
        <CardContent className="p-4">
          <div className="text-center">
            <h3 className="font-medium text-blue-900 dark:text-blue-100 mb-2">
              Need More Details?
            </h3>
            <p className="text-sm text-blue-700 dark:text-blue-300 mb-3">
              Switch to Developer Mode to see technical details, request/response data, and debugging information.
            </p>
            <div className="flex items-center justify-center space-x-2 text-xs text-blue-600 dark:text-blue-400">
              <i className="fas fa-lightbulb"></i>
              <span>Tip: Use Developer Mode for troubleshooting failed tests</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}