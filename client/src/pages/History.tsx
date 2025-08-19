import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { TestExecution, Project } from "@shared/schema";

interface ExecutionWithProject extends TestExecution {
  projectName?: string;
  project?: Project;
}

export default function History() {
  const { user, isLoading: authLoading, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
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
  }, [isAuthenticated, authLoading, toast]);

  const { data: executions, isLoading: executionsLoading } = useQuery<ExecutionWithProject[]>({
    queryKey: ["/api/user/executions"],
    enabled: isAuthenticated,
    retry: false,
  });

  const formatDate = (date: Date | string | null) => {
    if (!date) return 'Unknown';
    const d = new Date(date);
    return d.toLocaleDateString() + ' ' + d.toLocaleTimeString();
  };

  const formatDuration = (duration: number) => {
    const seconds = Math.floor(duration / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    
    if (hours > 0) {
      return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    } else {
      return `${seconds}s`;
    }
  };

  const getStatusColor = (status: string | null) => {
    switch (status) {
      case 'completed': return 'bg-green-100 text-green-800';
      case 'failed': return 'bg-red-100 text-red-800';
      case 'running': return 'bg-blue-100 text-blue-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusIcon = (status: string | null) => {
    switch (status) {
      case 'completed': return 'fas fa-check-circle text-green-600';
      case 'failed': return 'fas fa-times-circle text-red-600';
      case 'running': return 'fas fa-sync-alt animate-spin text-blue-600';
      default: return 'fas fa-circle text-gray-600';
    }
  };

  const downloadReport = async (executionId: string, projectName: string, executedAt: Date | string) => {
    try {
      const response = await fetch(`/api/user/executions/${executionId}/report`, {
        credentials: 'include',
      });
      
      if (!response.ok) {
        throw new Error('Failed to download report');
      }
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      
      // Generate filename with timestamp
      const date = new Date(executedAt);
      const timestamp = date.toISOString().replace(/[:]/g, '-').split('.')[0];
      a.download = `${projectName.replace(/\s+/g, '_')}_Report_${timestamp}.html`;
      
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast({
        title: "Download Started",
        description: "Report is being downloaded...",
      });
    } catch (error) {
      toast({
        title: "Download Failed",
        description: "Failed to download the report",
        variant: "destructive",
      });
    }
  };

  const viewReport = (executionId: string) => {
    setLocation(`/report/${executionId}`);
  };

  if (authLoading || !isAuthenticated) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center space-y-4">
          <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center animate-pulse">
            <i className="fas fa-flask text-white text-sm"></i>
          </div>
          <p className="text-sm text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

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
              <div className="border-l border-gray-200 h-6 mx-2"></div>
              <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                <i className="fas fa-history text-white text-sm"></i>
              </div>
              <div>
                <h1 className="text-lg font-semibold text-gray-900" data-testid="text-page-title">
                  Test Execution History
                </h1>
                <p className="text-xs text-gray-500" data-testid="text-page-subtitle">
                  View and download all your test reports
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center">
                <span className="text-xs text-white font-medium" data-testid="text-user-initials">
                  {user?.firstName?.[0] || 'U'}
                  {user?.lastName?.[0] || ''}
                </span>
              </div>
              <button
                onClick={() => window.location.href = '/api/logout'}
                className="text-gray-400 hover:text-gray-600"
                data-testid="button-logout"
              >
                <i className="fas fa-sign-out-alt"></i>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {executionsLoading ? (
          <div className="space-y-4">
            {[1, 2, 3, 4, 5].map(i => (
              <Card key={i} className="border border-gray-200 shadow-sm animate-pulse">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4 flex-1">
                      <div className="w-12 h-12 bg-gray-200 rounded-lg"></div>
                      <div className="flex-1">
                        <div className="h-5 bg-gray-200 rounded w-48 mb-2"></div>
                        <div className="h-4 bg-gray-200 rounded w-64 mb-2"></div>
                        <div className="h-3 bg-gray-200 rounded w-32"></div>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <div className="h-8 bg-gray-200 rounded w-20"></div>
                      <div className="h-8 bg-gray-200 rounded w-20"></div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : executions?.length === 0 ? (
          <Card className="border border-gray-200 shadow-sm">
            <CardContent className="p-12 text-center">
              <div className="w-16 h-16 bg-gray-100 rounded-lg flex items-center justify-center mx-auto mb-4">
                <i className="fas fa-history text-gray-400 text-2xl"></i>
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">No Test History</h3>
              <p className="text-sm text-gray-500 mb-4">
                You haven't run any tests yet. Go back to your dashboard to start testing.
              </p>
              <Button
                onClick={() => setLocation('/')}
                data-testid="button-go-dashboard"
              >
                <i className="fas fa-arrow-left mr-2"></i>
                Go to Dashboard
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {executions?.map((execution) => (
              <Card key={execution.id} className="border border-gray-200 shadow-sm">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4 flex-1">
                      <div className="w-12 h-12 bg-primary bg-opacity-10 rounded-lg flex items-center justify-center flex-shrink-0">
                        <i className="fas fa-project-diagram text-primary text-lg"></i>
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center space-x-3 mb-1">
                          <h3 className="text-lg font-medium text-gray-900" data-testid={`text-project-name-${execution.id}`}>
                            {execution.projectName || execution.project?.name || 'Unknown Project'}
                          </h3>
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(execution.status)}`}>
                            <i className={`${getStatusIcon(execution.status)} mr-1.5`}></i>
                            {(execution.status || 'pending').charAt(0).toUpperCase() + (execution.status || 'pending').slice(1)}
                          </span>
                        </div>
                        <div className="flex items-center space-x-6 text-sm text-gray-500">
                          <span className="flex items-center space-x-1">
                            <i className="fas fa-calendar-alt"></i>
                            <span>{formatDate(execution.startedAt)}</span>
                          </span>
                          <span className="flex items-center space-x-1">
                            <i className="fas fa-clock"></i>
                            <span>{execution.duration ? formatDuration(execution.duration) : 'N/A'}</span>
                          </span>
                          {execution.status === 'completed' && execution.results && (
                            <>
                              <span className="flex items-center space-x-1">
                                <i className="fas fa-check-circle text-green-600"></i>
                                <span>{(execution.results as any)?.passedTests || 0} passed</span>
                              </span>
                              <span className="flex items-center space-x-1">
                                <i className="fas fa-times-circle text-red-600"></i>
                                <span>{(execution.results as any)?.failedTests || 0} failed</span>
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center space-x-2">
                      {execution.status === 'completed' && (
                        <>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => viewReport(execution.id)}
                            data-testid={`button-view-${execution.id}`}
                          >
                            <i className="fas fa-eye mr-2"></i>
                            View Report
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => downloadReport(execution.id, execution.projectName || execution.project?.name || 'Report', execution.startedAt || new Date())}
                            data-testid={`button-download-${execution.id}`}
                          >
                            <i className="fas fa-download mr-2"></i>
                            Download
                          </Button>
                        </>
                      )}
                      {execution.status === 'failed' && execution.errorMessage && (
                        <div className="text-sm text-red-600 max-w-xs truncate" title={execution.errorMessage}>
                          <i className="fas fa-exclamation-triangle mr-1"></i>
                          {execution.errorMessage}
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}