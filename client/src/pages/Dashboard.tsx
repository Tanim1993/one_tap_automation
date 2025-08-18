import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CustomizableDashboard } from "@/components/dashboard/CustomizableDashboard";
import type { UserProject } from "@shared/schema";

export default function Dashboard() {
  const { user, isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();

  // Fetch user projects
  const { data: projects = [], isLoading: projectsLoading } = useQuery({
    queryKey: ['/api/user/projects'],
    enabled: !!user,
  });

  // Fetch user stats
  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['/api/user/stats'],
    enabled: !!user,
  });

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Welcome back, {user?.firstName || 'User'}!
          </h1>
          <p className="text-gray-600">
            Here's your testing overview and recent activities
          </p>
        </div>

        {/* Dashboard Tabs */}
        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="overview" data-testid="tab-overview">
              <i className="fas fa-chart-line mr-2"></i>
              Overview
            </TabsTrigger>
            <TabsTrigger value="projects" data-testid="tab-projects">
              <i className="fas fa-folder mr-2"></i>
              My Projects
            </TabsTrigger>
            <TabsTrigger value="insights" data-testid="tab-insights">
              <i className="fas fa-analytics mr-2"></i>
              Custom Insights
            </TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            {/* Quick Stats */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <Card data-testid="stat-projects">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-gray-600">
                    Assigned Projects
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-gray-900">
                    {statsLoading ? '...' : stats?.assignedProjects || '0'}
                  </div>
                  <p className="text-xs text-gray-500">
                    Active test projects
                  </p>
                </CardContent>
              </Card>

              <Card data-testid="stat-tests-today">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-gray-600">
                    Tests Today
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-gray-900">
                    {statsLoading ? '...' : stats?.testsToday || '0'}
                  </div>
                  <p className="text-xs text-gray-500">
                    Executions today
                  </p>
                </CardContent>
              </Card>

              <Card data-testid="stat-success-rate">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-gray-600">
                    Success Rate
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-green-600">
                    {statsLoading ? '...' : `${stats?.successRate || 0}%`}
                  </div>
                  <p className="text-xs text-gray-500">
                    Test success rate
                  </p>
                </CardContent>
              </Card>

              <Card data-testid="stat-failures">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-gray-600">
                    Failed Tests
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-red-600">
                    {statsLoading ? '...' : stats?.failures || '0'}
                  </div>
                  <p className="text-xs text-gray-500">
                    Tests failed
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Recent Projects */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <i className="fas fa-clock text-blue-600"></i>
                  <span>Recent Projects</span>
                </CardTitle>
                <CardDescription>
                  Your most recently updated test projects
                </CardDescription>
              </CardHeader>
              <CardContent>
                {projectsLoading ? (
                  <div className="space-y-4">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="animate-pulse">
                        <div className="h-16 bg-gray-200 rounded-lg"></div>
                      </div>
                    ))}
                  </div>
                ) : projects.length === 0 ? (
                  <div className="text-center py-8">
                    <i className="fas fa-folder-open text-gray-400 text-4xl mb-4"></i>
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">
                      No Projects Yet
                    </h3>
                    <p className="text-gray-600">
                      You haven't been assigned to any test projects yet.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {projects.slice(0, 5).map((project: UserProject) => (
                      <div
                        key={project.id}
                        className="flex items-center justify-between p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer"
                        onClick={() => setLocation(`/test/${project.id}`)}
                        data-testid={`project-${project.id}`}
                      >
                        <div className="flex-1">
                          <h4 className="font-medium text-gray-900">
                            {project.name}
                          </h4>
                          <p className="text-sm text-gray-600 mt-1">
                            {project.description || 'No description provided'}
                          </p>
                          <div className="flex items-center space-x-3 mt-2">
                            <Badge variant="outline" className="capitalize">
                              <i className={`fas ${project.testingTool === 'postman' ? 'fa-file-alt' : 'fa-code'} mr-1`}></i>
                              {project.testingTool}
                            </Badge>
                            <span className="text-xs text-gray-500">
                              {project.executionCount} executions
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center space-x-3">
                          {project.lastExecution && (
                            <Badge 
                              variant={project.lastExecution.status === 'completed' ? 'default' : 
                                      project.lastExecution.status === 'failed' ? 'destructive' : 'secondary'}
                            >
                              {project.lastExecution.status}
                            </Badge>
                          )}
                          <Button size="sm">
                            <i className="fas fa-play mr-2"></i>
                            Run Tests
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Projects Tab */}
          <TabsContent value="projects" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
              {projectsLoading ? (
                [...Array(6)].map((_, i) => (
                  <div key={i} className="animate-pulse">
                    <Card>
                      <CardHeader>
                        <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                        <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-2">
                          <div className="h-3 bg-gray-200 rounded"></div>
                          <div className="h-3 bg-gray-200 rounded w-2/3"></div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                ))
              ) : projects.length === 0 ? (
                <div className="col-span-full text-center py-12">
                  <i className="fas fa-folder-plus text-gray-400 text-6xl mb-4"></i>
                  <h3 className="text-xl font-semibold text-gray-900 mb-2">
                    No Projects Available
                  </h3>
                  <p className="text-gray-600 mb-6">
                    Contact your administrator to get assigned to test projects.
                  </p>
                </div>
              ) : (
                projects.map((project: UserProject) => (
                  <Card 
                    key={project.id} 
                    className="hover:shadow-lg transition-shadow cursor-pointer"
                    onClick={() => setLocation(`/test/${project.id}`)}
                    data-testid={`project-card-${project.id}`}
                  >
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <CardTitle className="text-lg">{project.name}</CardTitle>
                          <CardDescription className="mt-1">
                            {project.description || 'No description provided'}
                          </CardDescription>
                        </div>
                        <Badge variant="outline" className="capitalize">
                          <i className={`fas ${project.testingTool === 'postman' ? 'fa-file-alt' : 'fa-code'} mr-1`}></i>
                          {project.testingTool}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-gray-600">Total Runs:</span>
                        <span className="font-medium">{project.executionCount}</span>
                      </div>
                      
                      {project.lastExecution && (
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-gray-600">Last Status:</span>
                          <Badge 
                            variant={project.lastExecution.status === 'completed' ? 'default' : 
                                    project.lastExecution.status === 'failed' ? 'destructive' : 'secondary'}
                          >
                            {project.lastExecution.status}
                          </Badge>
                        </div>
                      )}
                      
                      <Button className="w-full mt-4" data-testid={`run-test-${project.id}`}>
                        <i className="fas fa-play mr-2"></i>
                        Run Tests
                      </Button>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          </TabsContent>

          {/* Custom Insights Tab */}
          <TabsContent value="insights">
            <CustomizableDashboard />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}