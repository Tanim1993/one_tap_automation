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
import { EnvironmentDialog } from "@/components/test-execution/EnvironmentDialog";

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

  // Debug log to check execution data
  console.log('Execution data:', execution);

  // Execute test mutation
  const executeMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', `/api/user/projects/${projectId}/execute`);
      return response.json();
    },
    onSuccess: (data) => {
      setCurrentExecution(data);
      
      // Start polling for execution results
      const pollExecution = () => {
        const interval = setInterval(async () => {
          try {
            // Fetch latest execution status
            const response = await fetch(`/api/user/projects/${projectId}/latest-execution`, {
              credentials: 'include'
            });
            const updatedExecution = await response.json();
            
            console.log('Polling execution:', updatedExecution);
            
            if (updatedExecution && updatedExecution.status === 'completed') {
              setCurrentExecution(updatedExecution);
              setIsExecuting(false);
              clearInterval(interval);
              
              // Invalidate cache to ensure fresh data
              queryClient.invalidateQueries({ 
                queryKey: ['/api/user/projects', projectId, 'latest-execution'] 
              });
              
              toast({
                title: "Test Execution Complete",
                description: `${updatedExecution.results?.tests?.length || 0} tests completed`,
              });
            } else if (updatedExecution && updatedExecution.status === 'running') {
              setCurrentExecution(updatedExecution);
              
              // If we have results during running state, use them for live stats
              if (updatedExecution.results && updatedExecution.results.tests) {
                console.log('Live test results available:', updatedExecution.results.tests.length);
              }
            }
          } catch (error) {
            console.error('Error polling execution:', error);
          }
        }, 3000); // Poll every 3 seconds to give tests time to execute
        
        // Store interval reference to clean up if component unmounts
        return interval;
      };
      
      const intervalRef = pollExecution();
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
              <h1 className="text-3xl font-bold text-gray-900">{(project as any)?.name || 'Unknown Project'}</h1>
              <p className="text-gray-600 mt-1">{(project as any)?.description || 'No description provided'}</p>
            </div>
            <div className="flex items-center space-x-3">
              <Badge variant="outline" className="capitalize">
                <i className={`fas ${(project as any)?.testingTool === 'postman' ? 'fa-file-alt' : 'fa-code'} mr-2`}></i>
                {(project as any)?.testingTool || 'Unknown'}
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
            projectName={(project as any)?.name}
            testingTool={(project as any)?.testingTool}
            collection={(project as any)?.configuration}
            onRunTests={(config) => {
              setShowPreview(false);
              setIsExecuting(true);
              
              // Initialize live tests based on selected tests only
              const allTestItems: any[] = [];
              if ((project as any)?.configuration?.item) {
                const parseItems = (items: any[]) => {
                  items.forEach((item) => {
                    if (item.item) {
                      parseItems(item.item);
                    } else {
                      allTestItems.push({
                        name: item.name || 'Unnamed Test',
                        method: item.request?.method || 'GET',
                        url: item.request?.url?.raw || item.request?.url || '',
                        status: 'pending'
                      });
                    }
                  });
                };
                parseItems((project as any).configuration.item);
              }
              
              // Filter to only selected tests
              const selectedTests = config.selectedTests.map(index => allTestItems[index]).filter(Boolean);
              setLiveTests(selectedTests);
              console.log('Selected tests for execution:', selectedTests.length);
              
              toast({
                title: "Running Selected Tests",
                description: `Executing ${selectedTests.length} selected test${selectedTests.length !== 1 ? 's' : ''}`,
              });
              
              // Store selected test indices for filtering results
              (window as any).__selectedTestIndices = config.selectedTests;
              console.log('Stored selected indices:', config.selectedTests);
              
              // Initialize live tests with only selected tests
              const testItems: any[] = [];
              if ((project as any)?.configuration?.item) {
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
                parseItems((project as any).configuration.item);
              }
              
              // Set live tests to only selected tests
              const selectedTestItems = config.selectedTests.map(index => testItems[index]).filter(Boolean);
              setLiveTests(selectedTestItems);
              console.log('Live tests set to selected:', selectedTestItems.length);
              
              // Pass selected tests to backend
              executeMutation.mutate({ selectedTests: config.selectedTests } as any);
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
              currentStep={`Executing ${(window as any).__selectedTestIndices?.length || liveTests.length} selected tests...`}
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
        {!showPreview && !isExecuting && (
          <div className="space-y-6">
            {/* View Mode Selector */}
            <ViewModeSelector 
              viewMode={viewMode}
              onViewModeChange={setViewMode}
            />

            {viewMode === 'business' ? (
              <BusinessModeView 
                results={(() => {
                  // Apply same filtering for business mode
                  const allTests = Array.isArray((currentExecution || execution as any)?.results?.tests) ? 
                    (currentExecution || execution as any).results.tests : [];
                  const selectedIndices = (window as any).__selectedTestIndices;
                  const filteredTests = selectedIndices ? 
                    selectedIndices.map((i: number) => allTests[i]).filter(Boolean) : allTests;
                  
                  return filteredTests.map((result: any) => ({
                    name: result.name,
                    status: result.status,
                    pmTest: result.pmTest || 'Test completed',
                    pmResult: result.pmResult || (result.status === 'passed' ? 'Success' : 'Failed'),
                    message: result.error || 'Test executed successfully'
                  }));
                })()}
                stats={(() => {
                  // Same statistics calculation as developer mode
                  const allTests = Array.isArray((currentExecution || execution as any)?.results?.tests) ? 
                    (currentExecution || execution as any).results.tests : [];
                  const selectedIndices = (window as any).__selectedTestIndices;
                  const filteredTests = selectedIndices ? 
                    selectedIndices.map((i: number) => allTests[i]).filter(Boolean) : allTests;
                  
                  return {
                    total: selectedIndices?.length || filteredTests.length,
                    passed: filteredTests.filter((r: any) => r.status === 'passed').length,
                    failed: filteredTests.filter((r: any) => r.status === 'failed').length,
                    duration: filteredTests.length > 0 ? 
                      filteredTests.reduce((sum: number, r: any) => sum + (r.duration || 0), 0) / 1000 : 0,
                    avgResponseTime: filteredTests.length > 0 ? 
                      filteredTests.reduce((sum: number, r: any) => sum + (r.duration || 0), 0) / filteredTests.length : 0
                  };
                })()}
              />
            ) : (
              <>
                {/* Test Result Summary */}
                <TestResultSummary 
                  stats={(() => {
                    // Get filtered test results based on selection
                    const allTests = Array.isArray((currentExecution || execution as any)?.results?.tests) ? 
                      (currentExecution || execution as any).results.tests : [];
                    const selectedIndices = (window as any).__selectedTestIndices;
                    const filteredTests = selectedIndices ? 
                      selectedIndices.map((i: number) => allTests[i]).filter(Boolean) : allTests;
                    
                    return {
                      total: selectedIndices?.length || filteredTests.length,
                      passed: filteredTests.filter((r: any) => r.status === 'passed').length,
                      failed: filteredTests.filter((r: any) => r.status === 'failed').length,
                      duration: filteredTests.length > 0 ? 
                        filteredTests.reduce((sum: number, r: any) => sum + (r.duration || 0), 0) / 1000 : 0,
                      avgResponseTime: filteredTests.length > 0 ? 
                        filteredTests.reduce((sum: number, r: any) => sum + (r.duration || 0), 0) / filteredTests.length : 0
                    };
                  })()}
                  status={isExecuting ? "running" : ((currentExecution || execution as any)?.status || "completed")}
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
                    {Array.isArray((execution as any)?.results?.tests) ? 
                      // Show only selected test results, not all tests
                      ((window as any).__selectedTestIndices ? 
                        (window as any).__selectedTestIndices.map((selectedIndex: number) => (execution as any).results.tests[selectedIndex]).filter(Boolean) :
                        (execution as any).results.tests
                      ).map((result: any, index: number) => (
                      <ApiDetailView
                        key={index}
                        index={index}
                        result={{
                          name: result.name,
                          method: result.request?.method || 'GET',
                          url: result.request?.url || result.url || '',
                          status: result.status,
                          responseTime: result.duration || 0,
                          statusCode: result.response?.statusCode || result.statusCode || 0,
                          responseSize: result.response?.size || '0KB',
                          assertions: result.assertions?.map((assertion: any) => ({
                            name: assertion.name || 'Test assertion',
                            passed: assertion.passed || false
                          })) || [
                            { name: 'Status code is valid', passed: result.status === 'passed' },
                            { name: 'Response time acceptable', passed: (result.duration || 0) < 500 }
                          ],
                          error: result.error,
                          request: {
                            method: result.request?.method || 'GET',
                            url: result.request?.url || result.url || '',
                            headers: result.request?.headers || {}
                          },
                          response: {
                            statusCode: result.response?.statusCode || result.statusCode || 0,
                            headers: result.response?.headers || {},
                            body: result.response?.body || result.responseBody || {}
                          }
                        }}
                      />
                    )) : []
                    }
                  </CardContent>
                </Card>

                {/* History Button */}
                <div className="flex justify-center">
                  <Button 
                    variant="outline"
                    onClick={() => setLocation(`/history/${(project as any)?.id || 'project'}`)}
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
        <EnvironmentDialog 
          isOpen={showEnvironmentDialog}
          onClose={() => setShowEnvironmentDialog(false)}
          project={project as any}
        />
      </div>
    </div>
  );
}