import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import type { TestExecution } from "@shared/schema";

interface ReportViewerProps {
  executionId: string;
}

export default function ReportViewer({ executionId }: ReportViewerProps) {
  const { isLoading: authLoading, isAuthenticated } = useAuth();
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

  const { data: execution, isLoading: executionLoading } = useQuery<TestExecution>({
    queryKey: [`/api/user/executions/${executionId}`],
    enabled: isAuthenticated && !!executionId,
    retry: false,
  });

  if (authLoading || !isAuthenticated || executionLoading) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center space-y-4">
          <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center animate-pulse">
            <i className="fas fa-flask text-white text-sm"></i>
          </div>
          <p className="text-sm text-gray-600">Loading report...</p>
        </div>
      </div>
    );
  }

  if (!execution) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="w-16 h-16 bg-gray-100 rounded-lg flex items-center justify-center mx-auto mb-4">
            <i className="fas fa-exclamation-triangle text-gray-400 text-2xl"></i>
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">Report Not Found</h3>
          <p className="text-sm text-gray-500 mb-4">
            The requested test report could not be found.
          </p>
          <Button onClick={() => setLocation('/history')}>
            <i className="fas fa-arrow-left mr-2"></i>
            Back to History
          </Button>
        </div>
      </div>
    );
  }

  if (!execution.htmlReport) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="w-16 h-16 bg-gray-100 rounded-lg flex items-center justify-center mx-auto mb-4">
            <i className="fas fa-file-alt text-gray-400 text-2xl"></i>
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">No Report Available</h3>
          <p className="text-sm text-gray-500 mb-4">
            This test execution doesn't have a report available.
          </p>
          <Button onClick={() => setLocation('/history')}>
            <i className="fas fa-arrow-left mr-2"></i>
            Back to History
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-3">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setLocation('/history')}
                data-testid="button-back-to-history"
              >
                <i className="fas fa-arrow-left mr-2"></i>
                Back to History
              </Button>
              <div className="border-l border-gray-200 h-6 mx-2"></div>
              <div>
                <h1 className="text-lg font-semibold text-gray-900" data-testid="text-report-title">
                  Test Report
                </h1>
                <p className="text-xs text-gray-500" data-testid="text-execution-info">
                  Execution ID: {execution.id}
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const blob = new Blob([execution.htmlReport!], { type: 'text/html' });
                  const url = window.URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `test-report-${execution.id}.html`;
                  document.body.appendChild(a);
                  a.click();
                  window.URL.revokeObjectURL(url);
                  document.body.removeChild(a);
                }}
                data-testid="button-download-report"
              >
                <i className="fas fa-download mr-2"></i>
                Download
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Report Content */}
      <div className="w-full h-full">
        <iframe
          srcDoc={execution.htmlReport}
          className="w-full"
          style={{ height: 'calc(100vh - 64px)' }}
          title="Test Report"
          sandbox="allow-scripts allow-same-origin"
          data-testid="iframe-report"
        />
      </div>
    </div>
  );
}