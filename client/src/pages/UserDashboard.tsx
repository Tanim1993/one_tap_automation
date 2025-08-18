import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import UserProjectCard from "@/components/user/UserProjectCard";
import type { UserProject } from "@shared/schema";

export default function UserDashboard() {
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

  const { data: userStats, isLoading: statsLoading } = useQuery({
    queryKey: ["/api/user/stats"],
    enabled: isAuthenticated,
    retry: false,
  });

  const { data: projects, isLoading: projectsLoading } = useQuery<UserProject[]>({
    queryKey: ["/api/user/projects"],
    enabled: isAuthenticated,
    retry: false,
  });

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

  const greeting = user?.firstName 
    ? `Welcome back, ${user.firstName}!` 
    : "Welcome back!";

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                <i className="fas fa-flask text-white text-sm"></i>
              </div>
              <div>
                <h1 className="text-lg font-semibold text-gray-900" data-testid="text-app-title">
                  TestFlow
                </h1>
                <p className="text-xs text-gray-500" data-testid="text-user-greeting">
                  {greeting}
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <button 
                className="p-2 text-gray-400 hover:text-gray-600 relative"
                data-testid="button-notifications"
              >
                <i className="fas fa-bell"></i>
                <span className="absolute -top-1 -right-1 h-3 w-3 bg-error rounded-full"></span>
              </button>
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
        {/* Stats Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
            <div className="text-center">
              <div className="text-2xl font-bold text-gray-900" data-testid="text-assigned-projects">
                {statsLoading ? '...' : (userStats as any)?.assignedProjects || 0}
              </div>
              <div className="text-sm text-gray-600">Assigned Projects</div>
            </div>
          </div>
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
            <div className="text-center">
              <div className="text-2xl font-bold text-success" data-testid="text-tests-today">
                {statsLoading ? '...' : (userStats as any)?.testsToday || 0}
              </div>
              <div className="text-sm text-gray-600">Tests Today</div>
            </div>
          </div>
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
            <div className="text-center">
              <div className="text-2xl font-bold text-warning" data-testid="text-success-rate">
                {statsLoading ? '...' : `${(userStats as any)?.successRate || 0}%`}
              </div>
              <div className="text-sm text-gray-600">Success Rate</div>
            </div>
          </div>
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
            <div className="text-center">
              <div className="text-2xl font-bold text-error" data-testid="text-failures">
                {statsLoading ? '...' : (userStats as any)?.failures || 0}
              </div>
              <div className="text-sm text-gray-600">Failed Tests</div>
            </div>
          </div>
        </div>

        {/* Projects Section */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900" data-testid="text-projects-title">
              My Projects
            </h2>
            <div className="flex items-center space-x-2">
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => setLocation('/history')}
                data-testid="button-history"
              >
                <i className="fas fa-history mr-2"></i>
                History
              </Button>
              <button 
                className="p-2 text-gray-400 hover:text-gray-600"
                data-testid="button-refresh-projects"
              >
                <i className="fas fa-sync-alt"></i>
              </button>
              <select 
                className="text-sm border border-gray-300 rounded-lg px-3 py-1 focus:ring-2 focus:ring-primary focus:border-transparent"
                data-testid="select-project-filter"
              >
                <option>All Projects</option>
                <option>Recently Run</option>
                <option>Failed Tests</option>
              </select>
            </div>
          </div>

          {/* Projects List */}
          {projectsLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map(i => (
                <div key={i} className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 animate-pulse">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-start space-x-4">
                      <div className="w-12 h-12 bg-gray-200 rounded-lg"></div>
                      <div className="flex-1">
                        <div className="h-5 bg-gray-200 rounded w-48 mb-2"></div>
                        <div className="h-4 bg-gray-200 rounded w-64 mb-2"></div>
                        <div className="h-3 bg-gray-200 rounded w-32"></div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : projects?.length === 0 ? (
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-12 text-center">
              <div className="w-16 h-16 bg-gray-100 rounded-lg flex items-center justify-center mx-auto mb-4">
                <i className="fas fa-inbox text-gray-400 text-2xl"></i>
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">No Projects Assigned</h3>
              <p className="text-sm text-gray-500">
                You haven't been assigned to any projects yet. Contact your administrator for access.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {projects?.map((project) => (
                <UserProjectCard key={project.id} project={project} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
