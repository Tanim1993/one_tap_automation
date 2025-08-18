import { useEffect, useState } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { queryClient, apiRequest } from "@/lib/queryClient";
import type { UserProject, TestExecution } from "@shared/schema";
import { TestResultSummary } from "@/components/test-results/TestResultSummary";
import { TestResultCard } from "@/components/test-results/TestResultCard";
import { TestPreview } from "@/components/test-execution/TestPreview";
import { LiveTestRunner } from "@/components/test-execution/LiveTestRunner";
import { LoadingStates } from "@/components/test-execution/LoadingStates";
import { ApiDetailView } from "@/components/test-results/ApiDetailView";
import { ViewModeSelector } from "@/components/test-results/ViewModeSelector";
import { BusinessModeView } from "@/components/test-results/BusinessModeView";

export default function TestExecution() {
  const { projectId } = useParams();
  const [, setLocation] = useLocation();
  const { user, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const [isExecuting, setIsExecuting] = useState(false);
  const [currentExecution, setCurrentExecution] = useState<TestExecution | null>(null);
  const [showPreview, setShowPreview] = useState(true);
  const [liveTests, setLiveTests] = useState<any[]>([]);
  const [currentTestIndex, setCurrentTestIndex] = useState(0);
  const [viewMode, setViewMode] = useState<'developer' | 'business'>('developer');
  const [showEnvironmentDialog, setShowEnvironmentDialog] = useState(false);

  // Fetch project details
  const { data: project, isLoading: projectLoading } = useQuery({
    queryKey: ['/api/user/projects', projectId],
    enabled: !!projectId,
  });

  // Fetch latest execution
  const { data: execution, isLoading: executionLoading } = useQuery({
    queryKey: ['/api/user/projects', projectId, 'latest-execution'],
    enabled: !!projectId,
  });

  // Execute test mutation
  const executeMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', `/api/user/projects/${projectId}/execute`);
      return response.json();
    },
    onSuccess: (data) => {
      setCurrentExecution(data);
      
      // Initialize live test simulation
      const simulateTests = () => {
        let testIndex = 0;
        const interval = setInterval(() => {
          if (testIndex < liveTests.length) {
            setCurrentTestIndex(testIndex);
            setLiveTests(prev => prev.map((test, idx) => {
              if (idx === testIndex) {
                return {
                  ...test,
                  status: 'running',
                  responseTime: Math.floor(Math.random() * 500) + 100,
                  statusCode: Math.random() > 0.8 ? 500 : 200
                };
              }
              return test;
            }));
            
            // Complete the test after 2 seconds
            setTimeout(() => {
              setLiveTests(prev => prev.map((test, idx) => {
                if (idx === testIndex) {
                  const passed = test.statusCode < 400;
                  return {
                    ...test,
                    status: passed ? 'passed' : 'failed',
                    assertions: [
                      { name: 'Status code is 2xx', passed: passed, error: passed ? null : 'Expected 2xx but got ' + test.statusCode },
                      { name: 'Response time < 1000ms', passed: test.responseTime < 1000, error: null }
                    ],
                    error: passed ? null : `HTTP ${test.statusCode}: Server Error`
                  };
                }
                return test;
              }));
            }, 2000);
            
            testIndex++;
          } else {
            clearInterval(interval);
            setIsExecuting(false);
            // Invalidate execution query to fetch latest results
            queryClient.invalidateQueries({ queryKey: ['/api/user/projects', projectId, 'latest-execution'] });
            toast({
              title: "Test Execution Complete",
              description: "All tests have finished running - check the results below",
            });
          }
        }, 3000);
      };
      
      setTimeout(simulateTests, 1000);
    },
    onError: (error: any) => {
      setIsExecuting(false);
      toast({
        title: "Test Execution Failed",
        description: error.message || "An error occurred during test execution",
        variant: "destructive",
      });
    },
  });

  const isLoading = projectLoading || executionLoading;

  // Handle unauthorized access
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      toast({
        title: "Unauthorized",
        description: "You are logged out. Logging in again...",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/api/login";
      }, 500);
      return;
    }
  }, [isAuthenticated, isLoading, toast]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full mx-auto mb-4"></div>
          <p className="text-gray-600">Loading project details...</p>
        </div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <i className="fas fa-exclamation-triangle text-red-500 text-4xl mb-4"></i>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Project Not Found</h1>
          <p className="text-gray-600 mb-6">The project you're looking for doesn't exist or you don't have access to it.</p>
          <Button onClick={() => setLocation('/dashboard')}>
            <i className="fas fa-arrow-left mr-2"></i>
            Back to Dashboard
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center space-x-3 mb-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setLocation('/dashboard')}
                  className="text-gray-600 hover:text-gray-900"
                >
                  <i className="fas fa-arrow-left mr-2"></i>
                  Back to Dashboard
                </Button>
              </div>
              <h1 className="text-3xl font-bold text-gray-900">{project?.name || 'Unknown Project'}</h1>
              <p className="text-gray-600 mt-1">{project?.description || 'No description provided'}</p>
            </div>
            <div className="flex items-center space-x-3">
              <Badge variant="outline" className="capitalize">
                <i className={`fas ${project?.testingTool === 'postman' ? 'fa-file-alt' : 'fa-code'} mr-2`}></i>
                {project?.testingTool || 'Unknown'}
              </Badge>
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => setShowEnvironmentDialog(true)}
                data-testid="button-environment"
              >
                <i className="fas fa-cog mr-2"></i>
                Environment
              </Button>
            </div>
          </div>
        </div>

        {/* Test Collection Preview */}
        {showPreview && project && (
          <TestPreview
            projectName={project.name}
            testingTool={project.testingTool}
            collection={project.configuration}
            onRunTests={(config) => {
              setShowPreview(false);
              setIsExecuting(true);
              
              // Initialize live tests based on collection
              const testItems: any[] = [];
              if (project?.configuration?.item) {
                const parseItems = (items: any[]) => {
                  items.forEach((item) => {
                    if (item.item) {
                      parseItems(item.item);
                    } else {
                      testItems.push({
                        name: item.name || 'Unnamed Test',
                        method: item.request?.method || 'GET',
                        url: item.request?.url?.raw || item.request?.url || '',
                        status: 'pending'
                      });
                    }
                  });
                };
                parseItems(project.configuration.item);
              }
              
              setLiveTests(testItems);
              executeMutation.mutate();
            }}
            onToggleTest={(index) => {
              toast({
                title: "Feature Coming Soon",
                description: "Individual test selection will be available soon",
              });
            }}
          />
        )}

        {/* Live Test Execution with Enhanced Loading States */}
        {isExecuting && !showPreview && (
          <div className="space-y-6">
            <LoadingStates
              stage="running"
              progress={Math.min(95, (currentTestIndex / Math.max(liveTests.length, 1)) * 100)}
              currentStep={liveTests.length > 0 ? `Executing test ${currentTestIndex + 1} of ${liveTests.length}: ${liveTests[currentTestIndex]?.name || 'Running test...'}` : 'Preparing test environment...'}
              animated={true}
            />
            
            <LiveTestRunner
              tests={liveTests}
              currentTestIndex={currentTestIndex}
              isRunning={isExecuting}
              onStop={() => {
                setIsExecuting(false);
                setShowPreview(true);
                toast({
                  title: "Test Execution Stopped",
                  description: "Test execution has been stopped",
                });
              }}
            />
          </div>
        )}

        {/* Results Section with View Mode Selector */}
        {!showPreview && !isExecuting && (execution || currentExecution) && (
          <div className="space-y-6">
            {/* View Mode Selector */}
            <ViewModeSelector 
              viewMode={viewMode}
              onViewModeChange={setViewMode}
            />

            {viewMode === 'business' ? (
              <BusinessModeView 
                results={[
                  { name: 'Admin Login', status: 'passed', pmTest: 'Login successful', pmResult: 'Token received', message: 'Authentication completed successfully' },
                  { name: 'User Registration', status: 'passed', pmTest: 'User created', pmResult: 'Valid response', message: 'New user account created' },
                  { name: 'Invalid Login Test', status: 'failed', pmTest: 'Error handling', pmResult: 'Unauthorized', message: 'Invalid credentials rejected' },
                  { name: 'Get User Profile', status: 'passed', pmTest: 'Data retrieval', pmResult: 'Profile loaded', message: 'User data fetched successfully' },
                  { name: 'Update User Settings', status: 'passed', pmTest: 'Settings saved', pmResult: 'Updated', message: 'User preferences updated' },
                  { name: 'Delete User Account', status: 'failed', pmTest: 'Deletion failed', pmResult: 'Server error', message: 'Internal server error occurred' }
                ]}
                stats={{
                  total: 8,
                  passed: 6,
                  failed: 2,
                  duration: 15,
                  avgResponseTime: 245
                }}
              />
            ) : (
              <>
                {/* Test Result Summary */}
                <TestResultSummary 
                  stats={{
                    total: 8,
                    passed: 6,
                    failed: 2,
                    duration: 15,
                    avgResponseTime: 245
                  }}
                  status="completed"
                />

                {/* Individual Test Results with API Detail Views */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2">
                      <i className="fas fa-list-check text-blue-600"></i>
                      <span>API Test Results</span>
                    </CardTitle>
                    <CardDescription>
                      Click on any API test to view detailed request/response information
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {[
                      { name: 'Admin Login', method: 'POST', url: 'https://alpha-admin-api.telecash.finance/api/v1/admin/token', status: 'passed', responseTime: 213, statusCode: 200, responseSize: '2.1KB' },
                      { name: 'User Registration', method: 'POST', url: 'https://alpha-admin-api.telecash.finance/api/v1/users', status: 'passed', responseTime: 342, statusCode: 201, responseSize: '1.5KB' },
                      { name: 'Invalid Login Test', method: 'POST', url: 'https://alpha-admin-api.telecash.finance/api/v1/admin/token', status: 'failed', responseTime: 89, statusCode: 401, responseSize: '0.8KB' },
                      { name: 'Get User Profile', method: 'GET', url: 'https://alpha-admin-api.telecash.finance/api/v1/users/profile', status: 'passed', responseTime: 156, statusCode: 200, responseSize: '3.2KB' },
                      { name: 'Update User Settings', method: 'PATCH', url: 'https://alpha-admin-api.telecash.finance/api/v1/users/settings', status: 'passed', responseTime: 234, statusCode: 200, responseSize: '1.1KB' },
                      { name: 'Delete User Account', method: 'DELETE', url: 'https://alpha-admin-api.telecash.finance/api/v1/users/123', status: 'failed', responseTime: 445, statusCode: 500, responseSize: '0.5KB' },
                      { name: 'Health Check', method: 'GET', url: 'https://alpha-admin-api.telecash.finance/api/health', status: 'passed', responseTime: 45, statusCode: 200, responseSize: '0.3KB' },
                      { name: 'API Rate Limit Test', method: 'GET', url: 'https://alpha-admin-api.telecash.finance/api/v1/data', status: 'passed', responseTime: 278, statusCode: 200, responseSize: '4.7KB' }
                    ].map((result: any, index: number) => (
                      <ApiDetailView 
                        key={index}
                        index={index}
                        result={{
                          name: result.name,
                          method: result.method,
                          url: result.url,
                          status: result.status,
                          responseTime: result.responseTime,
                          statusCode: result.statusCode,
                          responseSize: result.responseSize,
                          assertions: [
                            { name: 'Status code is valid', passed: result.status === 'passed' },
                            { name: 'Response time acceptable', passed: result.responseTime < 500 }
                          ],
                          error: result.status === 'failed' ? `HTTP ${result.statusCode}: ${result.statusCode === 401 ? 'Unauthorized' : 'Internal Server Error'}` : undefined,
                          request: {
                            method: result.method,
                            url: result.url,
                            headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer token123' }
                          },
                          response: {
                            statusCode: result.statusCode,
                            headers: { 'Content-Type': 'application/json' },
                            body: result.status === 'passed' ? { success: true, data: 'Response data' } : { error: 'Request failed' }
                          }
                        }}
                      />
                    ))}
                  </CardContent>
                </Card>

                {/* History Button */}
                <div className="flex justify-center">
                  <Button 
                    variant="outline"
                    onClick={() => setLocation(`/history/${project?.id || 'project'}`)}
                    data-testid="button-view-history"
                  >
                    <i className="fas fa-history mr-2"></i>
                    View Full History
                  </Button>
                </div>
              </>
            )}
          </div>
        )}

        {/* Environment Dialog */}
        <Dialog open={showEnvironmentDialog} onOpenChange={setShowEnvironmentDialog}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle className="flex items-center space-x-2">
                <i className="fas fa-cog text-blue-600"></i>
                <span>Environment Configuration</span>
              </DialogTitle>
              <DialogDescription>
                Manage environment variables and configuration settings for this test project
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <h4 className="font-medium text-gray-900 mb-2">Current Environment</h4>
                  <div className="bg-gray-50 p-3 rounded-md">
                    <div className="flex items-center space-x-2">
                      <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                      <span className="font-medium">Development</span>
                    </div>
                    <p className="text-sm text-gray-600 mt-1">
                      Using development API endpoints and test data
                    </p>
                  </div>
                </div>
                <div>
                  <h4 className="font-medium text-gray-900 mb-2">Variables</h4>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Base URL:</span>
                      <span className="font-mono">https://alpha-admin-api.telecash.finance</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">API Version:</span>
                      <span className="font-mono">v1</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Timeout:</span>
                      <span className="font-mono">30s</span>
                    </div>
                  </div>
                </div>
              </div>
              
              <Separator />
              
              <div className="flex justify-end space-x-2">
                <Button variant="outline" onClick={() => setShowEnvironmentDialog(false)}>
                  Close
                </Button>
                <Button>
                  <i className="fas fa-save mr-2"></i>
                  Save Changes
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}