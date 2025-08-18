import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useEffect } from "react";
import { isUnauthorizedError } from "@/lib/authUtils";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

import type { TestExecution } from "@shared/schema";

export default function AllHistory() {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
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

  // Fetch all test executions for the user
  const { data: executions = [], isLoading } = useQuery<TestExecution[]>({
    queryKey: ['/api/user/executions'],
    enabled: !!isAuthenticated,
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full mx-auto mb-4"></div>
          <p className="text-gray-600">Loading test history...</p>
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
                  onClick={() => setLocation('/')}
                  className="text-gray-600 hover:text-gray-900"
                >
                  <i className="fas fa-arrow-left mr-2"></i>
                  Back to Dashboard
                </Button>
              </div>
              <h1 className="text-3xl font-bold text-gray-900">Test History</h1>
              <p className="text-gray-600 mt-1">Complete history of all your test executions</p>
            </div>
            <div className="flex items-center space-x-3">
              <Button variant="outline" size="sm">
                <i className="fas fa-download mr-2"></i>
                Export All
              </Button>
            </div>
          </div>
        </div>

        {/* Test Executions */}
        {executions.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <i className="fas fa-history text-gray-400 text-4xl mb-4"></i>
              <h3 className="text-lg font-medium text-gray-900 mb-2">No Test History Found</h3>
              <p className="text-gray-600">
                You haven't run any tests yet. Start by executing a test from your projects.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {executions.map((execution: TestExecution) => (
              <Card key={execution.id} className="hover:shadow-lg transition-shadow">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-lg">{execution.projectId}</CardTitle>
                      <CardDescription>
                        Executed on {new Date(execution.startedAt!).toLocaleDateString()} at{' '}
                        {new Date(execution.startedAt!).toLocaleTimeString()}
                      </CardDescription>
                    </div>
                    <div className="flex items-center space-x-3">
                      <Badge 
                        variant={execution.status === 'completed' ? 'default' : 'destructive'}
                        className={execution.status === 'completed' ? 'bg-green-500' : ''}
                      >
                        {execution.status}
                      </Badge>
                      {execution.duration && (
                        <Badge variant="outline">
                          {execution.duration}ms
                        </Badge>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between">
                    <div className="text-sm text-gray-600">
                      <span>Test execution details and results</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setLocation(`/history/${execution.projectId}`)}
                      >
                        <i className="fas fa-eye mr-2"></i>
                        View Details
                      </Button>
                      <Button variant="outline" size="sm">
                        <i className="fas fa-download mr-2"></i>
                        Export
                      </Button>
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