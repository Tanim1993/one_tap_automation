import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface TestResult {
  name: string;
  method: string;
  url: string;
  status: 'passed' | 'failed';
  responseTime: number;
  statusCode: number;
  responseSize: string;
  error?: string;
  assertions?: Array<{
    name: string;
    passed: boolean;
    error?: string;
  }>;
}

interface TestResultCardProps {
  result: TestResult;
  index: number;
}

export function TestResultCard({ result, index }: TestResultCardProps) {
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

  const getStatusCodeColor = (code: number) => {
    if (code >= 200 && code < 300) return 'bg-green-100 text-green-800 border-green-200';
    if (code >= 400) return 'bg-red-100 text-red-800 border-red-200';
    return 'bg-yellow-100 text-yellow-800 border-yellow-200';
  };

  const isPassed = result.status === 'passed';

  return (
    <Card className={`border-l-4 transition-all hover:shadow-lg ${
      isPassed ? 'border-l-green-500 bg-green-50/30' : 'border-l-red-500 bg-red-50/30'
    }`}>
      <CardContent className="p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-3">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
              isPassed ? 'bg-green-500' : 'bg-red-500'
            }`}>
              <span className="text-white font-bold text-sm">
                {index + 1}
              </span>
            </div>
            
            <Badge variant={isPassed ? "default" : "destructive"} className="px-3 py-1 font-medium">
              {isPassed ? "✓ PASS" : "✗ FAIL"}
            </Badge>
            
            <span className={`px-3 py-1 rounded-md text-xs font-mono font-bold border ${getMethodColor(result.method)}`}>
              {result.method.toUpperCase()}
            </span>
            
            <h5 className="font-semibold text-gray-800 text-lg">{result.name}</h5>
          </div>
          
          <div className="flex items-center space-x-4 text-sm">
            <span className={`px-3 py-1 rounded-md font-mono font-bold border ${getStatusCodeColor(result.statusCode)}`}>
              {result.statusCode}
            </span>
            <span className="text-gray-600 font-medium">{result.responseTime}ms</span>
            <span className="text-gray-600">{result.responseSize}</span>
          </div>
        </div>
        
        {/* URL */}
        <div className="mb-4">
          <div className="text-xs text-gray-500 mb-2 font-medium uppercase tracking-wide">Request URL:</div>
          <div className="font-mono text-sm text-gray-700 bg-gray-100 p-3 rounded-md break-all border">
            {result.url}
          </div>
        </div>

        {/* Test Assertions */}
        {result.assertions && result.assertions.length > 0 && (
          <div className="space-y-3">
            <div className="text-sm font-semibold text-gray-700 uppercase tracking-wide">Test Validations:</div>
            {result.assertions.map((assertion, assertIndex) => (
              <div key={assertIndex} className={`flex items-start space-x-3 p-3 rounded-lg text-sm border ${
                assertion.passed ? 'bg-green-100 border-green-200' : 'bg-red-100 border-red-200'
              }`}>
                <span className={`font-bold text-lg ${
                  assertion.passed ? 'text-green-600' : 'text-red-600'
                }`}>
                  {assertion.passed ? "✓" : "✗"}
                </span>
                <div className="flex-1">
                  <div className={`font-medium ${
                    assertion.passed ? 'text-green-800' : 'text-red-800'
                  }`}>
                    {assertion.name}
                  </div>
                  {assertion.error && (
                    <div className="text-red-700 mt-2 text-xs bg-red-50 p-2 rounded border">
                      <strong>Error:</strong> {assertion.error}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Error Message */}
        {result.error && (
          <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg">
            <div className="text-red-800 font-medium text-sm">Error Details:</div>
            <div className="text-red-700 text-sm mt-1">{result.error}</div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}