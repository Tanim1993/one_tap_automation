import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

interface LiveTestItem {
  name: string;
  method: string;
  url: string;
  status: 'pending' | 'running' | 'passed' | 'failed';
  responseTime?: number;
  statusCode?: number;
  assertions?: Array<{
    name: string;
    passed: boolean;
    error?: string;
  }>;
  error?: string;
}

interface LiveTestRunnerProps {
  tests: LiveTestItem[];
  currentTestIndex: number;
  isRunning: boolean;
  onStop: () => void;
}

export function LiveTestRunner({ tests, currentTestIndex, isRunning, onStop }: LiveTestRunnerProps) {
  const [progress, setProgress] = useState(0);
  
  useEffect(() => {
    if (tests.length > 0) {
      const completedTests = tests.filter(test => test.status === 'passed' || test.status === 'failed').length;
      setProgress((completedTests / tests.length) * 100);
    }
  }, [tests]);

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'passed': return 'fas fa-check-circle text-green-500';
      case 'failed': return 'fas fa-times-circle text-red-500';
      case 'running': return 'fas fa-spinner fa-spin text-blue-500';
      default: return 'fas fa-circle text-gray-400';
    }
  };

  const getMethodColor = (method: string) => {
    switch (method.toUpperCase()) {
      case 'GET': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'POST': return 'bg-green-100 text-green-800 border-green-200';
      case 'PUT': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'PATCH': return 'bg-orange-100 text-orange-800 border-orange-200';
      case 'DELETE': return 'bg-red-100 text-red-800 border-red-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const passedCount = tests.filter(test => test.status === 'passed').length;
  const failedCount = tests.filter(test => test.status === 'failed').length;
  const totalCount = (window as any).__selectedTestIndices?.length || tests.length;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center space-x-2">
            <i className="fas fa-play-circle text-blue-600"></i>
            <span>Live Test Execution</span>
          </CardTitle>
          
          {isRunning && (
            <button
              onClick={onStop}
              className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
            >
              <i className="fas fa-stop mr-2"></i>
              Stop Tests
            </button>
          )}
        </div>
        
        {/* Progress Overview */}
        <div className="space-y-4">
          <div className="flex items-center justify-between text-sm">
            <span>Overall Progress</span>
            <span>{Math.round(progress)}% Complete</span>
          </div>
          <Progress value={progress} className="h-3" />
          
          <div className="flex items-center space-x-6 text-sm">
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-green-500 rounded-full"></div>
              <span>Passed: {passedCount}</span>
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-red-500 rounded-full"></div>
              <span>Failed: {failedCount}</span>
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-gray-400 rounded-full"></div>
              <span>Remaining: {totalCount - passedCount - failedCount}</span>
            </div>
          </div>
        </div>
      </CardHeader>
      
      <CardContent>
        <div className="space-y-3 max-h-96 overflow-y-auto">
          {tests.map((test, index) => (
            <div
              key={index}
              className={`border rounded-lg p-4 transition-all ${
                index === currentTestIndex && isRunning 
                  ? 'border-blue-500 bg-blue-50 shadow-md' 
                  : test.status === 'passed' 
                  ? 'border-green-200 bg-green-50'
                  : test.status === 'failed'
                  ? 'border-red-200 bg-red-50'
                  : 'border-gray-200 bg-white'
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center space-x-3">
                  <i className={getStatusIcon(test.status)}></i>
                  <span className="font-medium text-gray-900">{test.name}</span>
                  <span className={`px-2 py-1 rounded text-xs font-mono font-bold border ${getMethodColor(test.method)}`}>
                    {test.method.toUpperCase()}
                  </span>
                </div>
                
                <div className="flex items-center space-x-3 text-sm">
                  {test.responseTime !== undefined && (
                    <span className="text-gray-600">{test.responseTime}ms</span>
                  )}
                  {test.statusCode !== undefined && (
                    <Badge 
                      variant={test.statusCode >= 200 && test.statusCode < 300 ? "default" : "destructive"}
                    >
                      {test.statusCode}
                    </Badge>
                  )}
                </div>
              </div>
              
              <div className="text-xs text-gray-600 font-mono bg-gray-100 p-2 rounded mb-3">
                {test.url}
              </div>
              
              {/* Test Assertions */}
              {test.assertions && test.assertions.length > 0 && (
                <div className="space-y-2">
                  {test.assertions.map((assertion, assertIndex) => (
                    <div
                      key={assertIndex}
                      className={`flex items-start space-x-2 text-sm p-2 rounded ${
                        assertion.passed ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                      }`}
                    >
                      <i className={`${assertion.passed ? 'fas fa-check' : 'fas fa-times'} mt-0.5`}></i>
                      <div className="flex-1">
                        <div>{assertion.name}</div>
                        {assertion.error && (
                          <div className="text-xs mt-1 opacity-80">{assertion.error}</div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              
              {/* Error Details */}
              {test.error && (
                <div className="mt-3 p-3 bg-red-100 border border-red-200 rounded text-sm text-red-800">
                  <div className="font-medium">Error:</div>
                  <div>{test.error}</div>
                </div>
              )}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}