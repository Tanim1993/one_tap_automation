import { useEffect, useState } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { queryClient, apiRequest } from "@/lib/queryClient";
import type { UserProject, TestExecution } from "@shared/schema";

export default function TestExecution() {
  const { projectId } = useParams();
  const [, setLocation] = useLocation();
  const { user, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const [isExecuting, setIsExecuting] = useState(false);
  const [currentExecution, setCurrentExecution] = useState<TestExecution | null>(null);

  // Fetch project details
  const { data: project, isLoading: projectLoading } = useQuery<UserProject>({
    queryKey: [`/api/user/projects/${projectId}`],
    enabled: !!projectId && isAuthenticated,
  });

  // Poll for execution status
  const { data: execution, isLoading: executionLoading } = useQuery<TestExecution>({
    queryKey: ["/api/user/executions", currentExecution?.id],
    enabled: !!currentExecution?.id && isExecuting,
    refetchInterval: 2000, // Poll every 2 seconds
    refetchIntervalInBackground: true,
  });

  // Stop polling when execution completes
  useEffect(() => {
    if (execution && (execution.status === 'completed' || execution.status === 'failed')) {
      setIsExecuting(false);
    }
  }, [execution]);

  // Execute test mutation
  const executeMutation = useMutation({
    mutationFn: async (): Promise<TestExecution> => {
      const response = await fetch(`/api/user/projects/${projectId}/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include'
      });
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || `HTTP ${response.status}: ${response.statusText}`);
      }
      return await response.json();
    },
    onSuccess: (data: TestExecution) => {
      setCurrentExecution(data);
      setIsExecuting(true);
      toast({
        title: "Test Started",
        description: "Your test execution has begun. Watch the live progress below.",
      });
    },
    onError: (error) => {
      console.error('Test execution error:', error);
      toast({
        title: "Execution Failed",
        description: error.message || "Failed to start test execution. Please try again.",
        variant: "destructive",
      });
    },
  });

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-semibold mb-2">Authentication Required</h2>
          <p className="text-gray-600 mb-4">Please log in to access this test.</p>
          <Button onClick={() => window.location.href = '/api/login'}>
            Sign In
          </Button>
        </div>
      </div>
    );
  }

  if (projectLoading || !project) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center animate-pulse mb-4">
            <i className="fas fa-flask text-white text-sm"></i>
          </div>
          <p className="text-gray-600">Loading project...</p>
        </div>
      </div>
    );
  }

  const currentTest = execution || currentExecution;
  const results = currentTest?.results as any;
  const tests = results?.tests || [];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-3">
              <Button 
                variant="ghost" 
                size="sm"
                onClick={() => setLocation('/')}
                data-testid="button-back"
              >
                <i className="fas fa-arrow-left mr-2"></i>
                Back to Dashboard
              </Button>
              <Separator orientation="vertical" className="h-6" />
              <div>
                <h1 className="text-lg font-semibold text-gray-900" data-testid="text-project-name">
                  {project.name}
                </h1>
                <p className="text-sm text-gray-500">{project.description}</p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <Badge variant={project.status === 'active' ? 'default' : 'secondary'}>
                {project.status}
              </Badge>
              <Badge variant="outline">
                {project.testingTool}
              </Badge>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Test Control Panel */}
          <div className="lg:col-span-1">
            <Card>
              <CardHeader>
                <CardTitle>Test Control</CardTitle>
                <CardDescription>
                  Execute and monitor your automated tests
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Button
                  onClick={() => executeMutation.mutate()}
                  disabled={isExecuting || executeMutation.isPending}
                  className="w-full"
                  data-testid="button-run-test"
                >
                  {isExecuting ? (
                    <>
                      <i className="fas fa-spinner fa-spin mr-2"></i>
                      Running Tests...
                    </>
                  ) : (
                    <>
                      <i className="fas fa-play mr-2"></i>
                      Run Tests
                    </>
                  )}
                </Button>

                {currentTest && (
                  <div className="space-y-3">
                    <Separator />
                    <div className="text-sm space-y-2">
                      <div className="flex justify-between">
                        <span className="text-gray-600">Status:</span>
                        <Badge variant={
                          currentTest.status === 'completed' ? 'default' :
                          currentTest.status === 'failed' ? 'destructive' :
                          currentTest.status === 'running' ? 'secondary' : 'outline'
                        }>
                          {currentTest.status}
                        </Badge>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Started:</span>
                        <span className="text-gray-900">
                          {currentTest.startedAt ? new Date(currentTest.startedAt).toLocaleTimeString() : 'Unknown'}
                        </span>
                      </div>
                      {currentTest.duration && (
                        <div className="flex justify-between">
                          <span className="text-gray-600">Duration:</span>
                          <span className="text-gray-900">
                            {(currentTest.duration / 1000).toFixed(1)}s
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Live Test Results */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle>Live Test Results</CardTitle>
                <CardDescription>
                  Real-time monitoring of test execution
                </CardDescription>
              </CardHeader>
              <CardContent>
                {!currentTest ? (
                  <div className="text-center py-12">
                    <div className="w-16 h-16 bg-gray-100 rounded-lg flex items-center justify-center mx-auto mb-4">
                      <i className="fas fa-play text-gray-400 text-xl"></i>
                    </div>
                    <h3 className="text-lg font-medium text-gray-900 mb-2">Ready to Run Tests</h3>
                    <p className="text-gray-600">Click "Run Tests" to start execution and see live results here.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Test Overview */}
                    <div className="grid grid-cols-3 gap-4">
                      <div className="text-center p-3 bg-gray-50 rounded-lg">
                        <div className="text-2xl font-bold text-gray-900">
                          {results?.totalTests || 0}
                        </div>
                        <div className="text-sm text-gray-600">Total Tests</div>
                      </div>
                      <div className="text-center p-3 bg-green-50 rounded-lg">
                        <div className="text-2xl font-bold text-green-600">
                          {results?.passedTests || 0}
                        </div>
                        <div className="text-sm text-gray-600">Passed</div>
                      </div>
                      <div className="text-center p-3 bg-red-50 rounded-lg">
                        <div className="text-2xl font-bold text-red-600">
                          {results?.failedTests || 0}
                        </div>
                        <div className="text-sm text-gray-600">Failed</div>
                      </div>
                    </div>

                    <Separator />

                    {/* Individual Test Results */}
                    <div className="space-y-3">
                      <h4 className="font-medium text-gray-900">Test Details</h4>
                      {tests.length > 0 ? (
                        tests.map((test: any, index: number) => (
                          <div key={index} className="border border-gray-200 rounded-lg p-4">
                            <div className="flex items-center justify-between mb-2">
                              <div className="flex items-center space-x-3">
                                <Badge variant={test.status === 'passed' ? 'default' : 'destructive'}>
                                  {test.status === 'passed' ? (
                                    <i className="fas fa-check mr-1"></i>
                                  ) : (
                                    <i className="fas fa-times mr-1"></i>
                                  )}
                                  {test.status}
                                </Badge>
                                <span className="font-medium">{test.name}</span>
                              </div>
                              <span className="text-sm text-gray-500">
                                {test.duration}ms
                              </span>
                            </div>
                            {test.error && (
                              <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded text-sm text-red-700">
                                {test.error}
                              </div>
                            )}
                            {test.request && (
                              <div className="mt-2 text-sm text-gray-600">
                                <strong>{test.request.method}</strong> {test.request.url}
                              </div>
                            )}
                          </div>
                        ))
                      ) : isExecuting ? (
                        <div className="text-center py-8">
                          <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center animate-pulse mx-auto mb-2">
                            <i className="fas fa-spinner fa-spin text-white text-sm"></i>
                          </div>
                          <p className="text-gray-600">Tests are running, results will appear here...</p>
                        </div>
                      ) : currentTest.status === 'failed' ? (
                        <div className="text-center py-8">
                          <div className="w-8 h-8 bg-red-500 rounded-lg flex items-center justify-center mx-auto mb-2">
                            <i className="fas fa-exclamation-triangle text-white text-sm"></i>
                          </div>
                          <p className="text-red-600 font-medium">Test execution failed</p>
                          <p className="text-gray-600 text-sm mt-1">
                            {currentTest.errorMessage || 'An error occurred during test execution'}
                          </p>
                        </div>
                      ) : null}
                    </div>

                    {/* Action Buttons */}
                    {currentTest.status === 'completed' || currentTest.status === 'failed' ? (
                      <div className="flex space-x-3 pt-4 border-t">
                        <Button
                          variant="outline"
                          onClick={() => executeMutation.mutate()}
                          data-testid="button-retry-test"
                        >
                          <i className="fas fa-redo mr-2"></i>
                          Retry Test
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => {
                            // TODO: Implement AI analysis
                            toast({
                              title: "AI Analysis",
                              description: "AI analysis feature coming soon!",
                            });
                          }}
                          data-testid="button-ai-analysis"
                        >
                          <i className="fas fa-robot mr-2"></i>
                          AI Analysis
                        </Button>
                      </div>
                    ) : null}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}