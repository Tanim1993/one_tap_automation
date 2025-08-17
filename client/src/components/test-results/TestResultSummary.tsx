import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

interface TestStats {
  total: number;
  passed: number;
  failed: number;
  duration: number;
  avgResponseTime: number;
}

interface TestResultSummaryProps {
  stats: TestStats;
  status: 'completed' | 'failed' | 'running';
}

export function TestResultSummary({ stats, status }: TestResultSummaryProps) {
  const successRate = stats.total > 0 ? Math.round((stats.passed / stats.total) * 100) : 0;
  
  const getStatusColor = () => {
    if (status === 'running') return 'bg-blue-500';
    if (stats.failed === 0) return 'bg-green-500';
    if (stats.passed > stats.failed) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  const getStatusText = () => {
    if (status === 'running') return 'Tests Running...';
    if (stats.failed === 0) return 'All Tests Passed!';
    if (stats.passed > stats.failed) return 'Some Tests Failed';
    return 'Most Tests Failed';
  };

  const getStatusIcon = () => {
    if (status === 'running') return 'fas fa-spinner fa-spin';
    if (stats.failed === 0) return 'fas fa-check-circle';
    if (stats.passed > stats.failed) return 'fas fa-exclamation-triangle';
    return 'fas fa-times-circle';
  };

  return (
    <Card className="border-2 border-l-8" style={{ borderLeftColor: getStatusColor().replace('bg-', '#') }}>
      <CardContent className="p-6">
        {/* Status Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-3">
            <div className={`w-12 h-12 rounded-full ${getStatusColor()} flex items-center justify-center`}>
              <i className={`${getStatusIcon()} text-white text-xl`}></i>
            </div>
            <div>
              <h3 className="text-xl font-bold text-gray-800">{getStatusText()}</h3>
              <p className="text-gray-600">
                {status === 'running' 
                  ? 'Please wait while tests are executing...'
                  : `${stats.total} tests completed in ${stats.duration}s`
                }
              </p>
            </div>
          </div>
          
          {status !== 'running' && (
            <div className="text-right">
              <div className="text-3xl font-bold text-gray-800">{successRate}%</div>
              <div className="text-sm text-gray-600">Success Rate</div>
            </div>
          )}
        </div>

        {/* Progress Bar */}
        {status !== 'running' && (
          <div className="mb-6">
            <div className="flex justify-between text-sm text-gray-600 mb-2">
              <span>Test Results</span>
              <span>{stats.passed} of {stats.total} passed</span>
            </div>
            <Progress 
              value={successRate} 
              className={`h-3 ${
                successRate === 100 ? '[&>div]:bg-green-500' :
                successRate >= 70 ? '[&>div]:bg-yellow-500' :
                '[&>div]:bg-red-500'
              }`}
            />
          </div>
        )}

        {/* Statistics Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="text-center p-4 bg-green-50 rounded-lg border border-green-200">
            <div className="text-2xl font-bold text-green-700">{stats.passed}</div>
            <div className="text-sm text-green-600 font-medium">Passed</div>
            <i className="fas fa-check text-green-500 mt-1"></i>
          </div>
          
          <div className="text-center p-4 bg-red-50 rounded-lg border border-red-200">
            <div className="text-2xl font-bold text-red-700">{stats.failed}</div>
            <div className="text-sm text-red-600 font-medium">Failed</div>
            <i className="fas fa-times text-red-500 mt-1"></i>
          </div>
          
          <div className="text-center p-4 bg-blue-50 rounded-lg border border-blue-200">
            <div className="text-2xl font-bold text-blue-700">{stats.duration}s</div>
            <div className="text-sm text-blue-600 font-medium">Duration</div>
            <i className="fas fa-clock text-blue-500 mt-1"></i>
          </div>
          
          <div className="text-center p-4 bg-purple-50 rounded-lg border border-purple-200">
            <div className="text-2xl font-bold text-purple-700">{stats.avgResponseTime}ms</div>
            <div className="text-sm text-purple-600 font-medium">Avg Response</div>
            <i className="fas fa-tachometer-alt text-purple-500 mt-1"></i>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}