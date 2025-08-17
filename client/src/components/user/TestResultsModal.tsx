import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { TestExecution, UserProject } from "@shared/schema";

interface TestResultsModalProps {
  execution: TestExecution;
  project: UserProject;
  open: boolean;
  onClose: () => void;
}

export default function TestResultsModal({ execution, project, open, onClose }: TestResultsModalProps) {
  const formatDuration = (ms?: number | null) => {
    if (!ms || ms === null) return '0s';
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    }
    return `${seconds}s`;
  };

  const formatTimestamp = (date?: Date | string | null) => {
    if (!date) return 'Unknown';
    const execDate = new Date(date);
    return execDate.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const results = execution.results as any;
  const isSuccess = execution.status === 'completed';
  const tests = results?.tests || [];
  const totalTests = results?.totalTests || 0;
  const passedTests = results?.passedTests || 0;
  const failedTests = results?.failedTests || 0;

  const handleShare = () => {
    const shareText = `TestFlow Results - ${project.name}\n` +
      `Status: ${isSuccess ? 'Passed' : 'Failed'}\n` +
      `Tests: ${passedTests}/${totalTests} passed\n` +
      `Duration: ${formatDuration(execution.duration)}\n` +
      `Executed: ${formatTimestamp(execution.startedAt)}`;

    if (navigator.share) {
      navigator.share({
        title: `TestFlow Results - ${project.name}`,
        text: shareText,
      });
    } else {
      navigator.clipboard.writeText(shareText);
    }
  };

  const handleWhatsAppShare = () => {
    const shareText = `*TestFlow Results* - ${project.name}%0A` +
      `Status: ${isSuccess ? '✅ Passed' : '❌ Failed'}%0A` +
      `Tests: ${passedTests}/${totalTests} passed%0A` +
      `Duration: ${formatDuration(execution.duration)}%0A` +
      `Executed: ${formatTimestamp(execution.startedAt)}`;

    window.open(`https://wa.me/?text=${shareText}`, '_blank');
  };

  const downloadReport = () => {
    const reportData = {
      project: project.name,
      executionId: execution.id,
      status: execution.status,
      startedAt: execution.startedAt,
      completedAt: execution.completedAt,
      duration: execution.duration,
      results: execution.results,
    };

    const blob = new Blob([JSON.stringify(reportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name}-test-results-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader className="flex-shrink-0 border-b border-gray-200 pb-4">
          <div className="flex items-center justify-between">
            <div>
              <DialogTitle className="text-xl font-semibold text-gray-900" data-testid="text-results-title">
                {project.name} - Test Results
              </DialogTitle>
              <p className="text-sm text-gray-600" data-testid="text-execution-timestamp">
                Executed on {formatTimestamp(execution.startedAt)}
              </p>
            </div>
            <div className="flex items-center space-x-3">
              <Button
                variant="outline"
                size="sm"
                onClick={handleShare}
                data-testid="button-share-results"
              >
                <i className="fas fa-share mr-2"></i>
                Share
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={onClose}
                data-testid="button-close-results"
              >
                <i className="fas fa-times"></i>
              </Button>
            </div>
          </div>
        </DialogHeader>

        <ScrollArea className="flex-1 p-6">
          <div className="space-y-6">
            {/* Test Summary */}
            <div className={`${isSuccess ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'} border rounded-lg p-4`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className={`w-8 h-8 ${isSuccess ? 'bg-success' : 'bg-error'} rounded-full flex items-center justify-center`}>
                    <i className={`fas fa-${isSuccess ? 'check' : 'times'} text-white`}></i>
                  </div>
                  <div>
                    <p className={`font-medium ${isSuccess ? 'text-green-800' : 'text-red-800'}`}>
                      {isSuccess ? 'All Tests Passed' : 'Test Execution Failed'}
                    </p>
                    <p className={`text-sm ${isSuccess ? 'text-green-700' : 'text-red-700'}`} data-testid="text-test-summary">
                      {execution.status === 'failed' && execution.errorMessage 
                        ? execution.errorMessage
                        : `${passedTests} of ${totalTests} tests completed successfully`
                      }
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className={`text-2xl font-bold ${isSuccess ? 'text-success' : 'text-error'}`} data-testid="text-execution-duration">
                    {formatDuration(execution.duration)}
                  </p>
                  <p className={`text-sm ${isSuccess ? 'text-green-700' : 'text-red-700'}`}>
                    Total Duration
                  </p>
                </div>
              </div>
            </div>

            {/* Error Message for Failed Executions */}
            {execution.status === 'failed' && execution.errorMessage && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                <div className="flex items-start space-x-2">
                  <i className="fas fa-exclamation-triangle text-error mt-0.5"></i>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-red-800">Execution Error</p>
                    <p className="text-sm text-red-700" data-testid="text-error-message">
                      {execution.errorMessage}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Test Details */}
            {tests.length > 0 && (
              <div className="space-y-4">
                <h3 className="text-lg font-medium text-gray-900">Test Details</h3>
                
                <div className="space-y-2">
                  {tests.map((test: any, index: number) => (
                    <details key={index} className="border border-gray-200 rounded-lg">
                      <summary className="flex items-center justify-between p-4 cursor-pointer hover:bg-gray-50">
                        <div className="flex items-center space-x-3">
                          <div className={`w-6 h-6 ${test.status === 'passed' ? 'bg-success' : 'bg-error'} rounded-full flex items-center justify-center`}>
                            <i className={`fas fa-${test.status === 'passed' ? 'check' : 'times'} text-white text-xs`}></i>
                          </div>
                          <div>
                            <p className="font-medium text-gray-900" data-testid={`text-test-name-${index}`}>
                              {test.name}
                            </p>
                            {test.request?.method && test.request?.url && (
                              <p className="text-sm text-gray-600">
                                {test.request.method} {typeof test.request.url === 'string' ? test.request.url : test.request.url?.raw || ''}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center space-x-4">
                          <span className="text-sm text-gray-500" data-testid={`text-test-duration-${index}`}>
                            {formatDuration(test.duration)}
                          </span>
                          <i className="fas fa-chevron-down text-gray-400"></i>
                        </div>
                      </summary>

                      <div className="border-t border-gray-200 p-4 bg-gray-50">
                        {test.error && (
                          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded">
                            <p className="text-sm font-medium text-red-800">Error</p>
                            <p className="text-sm text-red-700">{test.error}</p>
                          </div>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                          {(test as any).request && (
                            <div>
                              <h4 className="font-medium text-gray-900 mb-2">Request</h4>
                              <pre className="bg-white border border-gray-200 rounded p-3 text-xs overflow-x-auto max-h-48">
                                {JSON.stringify(test.request, null, 2)}
                              </pre>
                            </div>
                          )}
                          
                          {test.response && (
                            <div>
                              <h4 className="font-medium text-gray-900 mb-2">Response</h4>
                              <pre className="bg-white border border-gray-200 rounded p-3 text-xs overflow-x-auto max-h-48">
                                {JSON.stringify(test.response, null, 2)}
                              </pre>
                            </div>
                          )}
                        </div>
                      </div>
                    </details>
                  ))}
                </div>
              </div>
            )}

            {/* Raw Results Data for debugging */}
            {execution.results && (
              <details className="border border-gray-200 rounded-lg">
                <summary className="p-4 cursor-pointer hover:bg-gray-50 font-medium text-gray-900">
                  Raw Results Data
                </summary>
                <div className="border-t border-gray-200 p-4 bg-gray-50">
                  <pre className="bg-white border border-gray-200 rounded p-3 text-xs overflow-x-auto max-h-96">
                    {JSON.stringify(execution.results, null, 2)}
                  </pre>
                </div>
              </details>
            )}
          </div>
        </ScrollArea>

        {/* Footer Actions */}
        <div className="flex-shrink-0 bg-gray-50 border-t border-gray-200 px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Button
                variant="outline"
                size="sm"
                onClick={downloadReport}
                data-testid="button-download-report"
              >
                <i className="fas fa-download mr-2"></i>
                Download Report
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleWhatsAppShare}
                className="bg-green-100 text-green-700 hover:bg-green-200"
                data-testid="button-share-whatsapp"
              >
                <i className="fab fa-whatsapp mr-2"></i>
                Share on WhatsApp
              </Button>
            </div>
            <Button 
              variant="ghost" 
              onClick={onClose}
              data-testid="button-close"
            >
              Close
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
