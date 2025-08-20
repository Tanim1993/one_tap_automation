import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import TestResultsModal from "./TestResultsModal";
import type { UserProject, TestExecution } from "@shared/schema";

interface UserProjectCardProps {
  project: UserProject;
}

export default function UserProjectCard({ project }: UserProjectCardProps) {
  const [showResults, setShowResults] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [, navigate] = useLocation();
  const { toast } = useToast();

  const executeTestMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', `/api/user/projects/${project.id}/execute`);
      return response.json();
    },
    onSuccess: (data) => {
      setIsRunning(true);
      toast({
        title: "Test Started",
        description: "Test execution has begun. You'll be notified when it completes.",
      });

      // Poll for results
      const pollInterval = setInterval(async () => {
        try {
          const response = await fetch(`/api/user/executions/${data.executionId}`, {
            credentials: 'include',
          });
          const execution: TestExecution = await response.json();

          if (execution.status === 'completed' || execution.status === 'failed') {
            setIsRunning(false);
            clearInterval(pollInterval);
            
            queryClient.invalidateQueries({ queryKey: ["/api/user/projects"] });
            queryClient.invalidateQueries({ queryKey: ["/api/user/stats"] });

            toast({
              title: execution.status === 'completed' ? "Test Completed" : "Test Failed",
              description: execution.status === 'completed' 
                ? "Test executed successfully!" 
                : execution.errorMessage || "Test execution failed",
              variant: execution.status === 'completed' ? "default" : "destructive",
            });
          }
        } catch (error) {
          console.error('Error polling execution status:', error);
        }
      }, 2000);

      // Stop polling after 10 minutes
      setTimeout(() => {
        clearInterval(pollInterval);
        setIsRunning(false);
      }, 600000);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const getStatusColor = (status?: string) => {
    switch (status) {
      case 'completed': return 'bg-success bg-opacity-10 text-success';
      case 'failed': return 'bg-error bg-opacity-10 text-error';
      case 'running': return 'bg-blue-500 bg-opacity-10 text-blue-600';
      default: return 'bg-gray-100 text-gray-600';
    }
  };

  const getStatusIcon = (status?: string) => {
    switch (status) {
      case 'completed': return 'fas fa-check';
      case 'failed': return 'fas fa-times';
      case 'running': return 'fas fa-sync-alt animate-spin';
      default: return 'fas fa-circle';
    }
  };

  const getStatusText = (status?: string) => {
    switch (status) {
      case 'completed': return 'Passed';
      case 'failed': return 'Failed';
      case 'running': return 'Running';
      default: return 'Ready';
    }
  };

  const getTestingToolIcon = (tool: string) => {
    switch (tool) {
      case 'postman': return 'fas fa-paper-plane text-orange-500';
      case 'playwright': return 'fas fa-play text-blue-500';
      case 'selenium': return 'fas fa-robot text-green-600';
      default: return 'fas fa-cog text-gray-600';
    }
  };

  const formatLastRun = (date?: Date | string | null) => {
    if (!date) return 'Never run';
    const runDate = new Date(date);
    if (isNaN(runDate.getTime())) return 'Never run';
    
    const now = new Date();
    const diffMs = now.getTime() - runDate.getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffHours / 24);

    if (diffHours < 1) return 'Less than an hour ago';
    if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
    if (diffDays < 30) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
    return runDate.toLocaleDateString();
  };

  const currentStatus = isRunning ? 'running' : project.lastExecution?.status;

  return (
    <>
      <Card className="border border-gray-200 shadow-sm" data-testid={`card-project-${project.id}`}>
        <CardContent className="p-6">
          <div className="flex items-start justify-between mb-4">
            <div className="flex items-start space-x-4 flex-1">
              <div className="w-12 h-12 bg-primary bg-opacity-10 rounded-lg flex items-center justify-center flex-shrink-0">
                <i className="fas fa-project-diagram text-primary text-lg"></i>
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-medium text-gray-900 mb-1" data-testid={`text-project-name-${project.id}`}>
                  {project.name}
                </h3>
                <p className="text-sm text-gray-600 mb-2" data-testid={`text-project-description-${project.id}`}>
                  {project.description || 'No description provided'}
                </p>
                <div className="flex items-center space-x-4 text-sm text-gray-500">
                  <span className="flex items-center space-x-1">
                    <i className={getTestingToolIcon(project.testingTool)}></i>
                    <span className="capitalize">{project.testingTool}</span>
                  </span>
                  <span className="flex items-center space-x-1">
                    <i className="fas fa-clock"></i>
                    <span>Last run: {formatLastRun(project.lastExecution?.startedAt)}</span>
                  </span>
                </div>
              </div>
            </div>
            
            {/* Enter button in the middle right */}
            <div className="flex items-center space-x-4">
              <Button
                onClick={() => navigate(`/test/${project.id}`)}
                size="sm"
                className="inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-medium ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 hover:bg-primary/90 h-9 rounded-md px-3 bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white border-0 shadow-md hover:shadow-lg transition-all duration-200 pl-[12px] pr-[12px] mt-[29px] mb-[29px]"
                data-testid={`button-enter-${project.id}`}
              >
                <i className="fas fa-arrow-right mr-2"></i>
                Enter
              </Button>
              

            </div>
          </div>

          {/* Error Display */}
          {project.lastExecution?.status === 'failed' && project.lastExecution.errorMessage && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-4">
              <div className="flex items-start space-x-2">
                <i className="fas fa-exclamation-triangle text-error mt-0.5"></i>
                <div className="flex-1">
                  <p className="text-sm text-red-800 font-medium">Test Failed</p>
                  <p className="text-sm text-red-700">{project.lastExecution.errorMessage}</p>
                </div>
              </div>
            </div>
          )}




        </CardContent>
      </Card>

      {project.lastExecution && (
        <TestResultsModal
          execution={project.lastExecution}
          project={project}
          open={showResults}
          onClose={() => setShowResults(false)}
        />
      )}
    </>
  );
}
