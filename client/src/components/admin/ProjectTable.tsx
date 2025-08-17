import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import CreateProjectModal from "./CreateProjectModal";
import type { ProjectWithAssignments } from "@shared/schema";

export default function ProjectTable() {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const { toast } = useToast();

  const { data: projects, isLoading } = useQuery<ProjectWithAssignments[]>({
    queryKey: ["/api/admin/projects"],
    retry: false,
  });

  const deleteProjectMutation = useMutation({
    mutationFn: async (projectId: string) => {
      await apiRequest("DELETE", `/api/admin/projects/${projectId}`);
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Project deleted successfully",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/projects"] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const filteredProjects = projects?.filter(project => {
    const matchesSearch = project.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         project.description?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === "all" || project.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-success bg-opacity-10 text-success';
      case 'draft': return 'bg-warning bg-opacity-10 text-warning';
      case 'inactive': return 'bg-gray-100 text-gray-600';
      default: return 'bg-gray-100 text-gray-600';
    }
  };

  const getTestingToolIcon = (tool: string) => {
    switch (tool) {
      case 'postman': return 'fas fa-paper-plane text-orange-600';
      case 'playwright': return 'fas fa-play text-blue-600';
      case 'selenium': return 'fas fa-robot text-green-600';
      default: return 'fas fa-cog text-gray-600';
    }
  };

  const getTestingToolColor = (tool: string) => {
    switch (tool) {
      case 'postman': return 'bg-orange-100';
      case 'playwright': return 'bg-blue-100';
      case 'selenium': return 'bg-green-100';
      default: return 'bg-gray-100';
    }
  };

  const handleDeleteProject = (projectId: string) => {
    if (confirm('Are you sure you want to delete this project? This action cannot be undone.')) {
      deleteProjectMutation.mutate(projectId);
    }
  };

  return (
    <>
      <Card className="border border-gray-200 shadow-sm">
        <CardHeader className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg font-semibold text-gray-900">
              Projects
            </CardTitle>
            <div className="flex items-center space-x-3">
              <div className="relative">
                <Input
                  type="text"
                  placeholder="Search projects..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 pr-4 py-2 w-64"
                  data-testid="input-search-projects"
                />
                <i className="fas fa-search absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400"></i>
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-48" data-testid="select-status-filter">
                  <SelectValue placeholder="All Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                  <SelectItem value="draft">Draft</SelectItem>
                </SelectContent>
              </Select>
              <Button
                onClick={() => setShowCreateModal(true)}
                className="bg-primary text-white hover:bg-blue-600"
                data-testid="button-create-project"
              >
                <i className="fas fa-plus mr-2"></i>
                New Project
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center">
              <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center mx-auto mb-4 animate-pulse">
                <i className="fas fa-flask text-white text-sm"></i>
              </div>
              <p className="text-sm text-gray-600">Loading projects...</p>
            </div>
          ) : filteredProjects?.length === 0 ? (
            <div className="p-12 text-center">
              <div className="w-16 h-16 bg-gray-100 rounded-lg flex items-center justify-center mx-auto mb-4">
                <i className="fas fa-inbox text-gray-400 text-2xl"></i>
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">No Projects Found</h3>
              <p className="text-sm text-gray-500 mb-4">
                {searchTerm || statusFilter !== "all" 
                  ? "Try adjusting your search or filters"
                  : "Get started by creating your first project"
                }
              </p>
              {!searchTerm && statusFilter === "all" && (
                <Button
                  onClick={() => setShowCreateModal(true)}
                  className="bg-primary text-white hover:bg-blue-600"
                  data-testid="button-create-first-project"
                >
                  <i className="fas fa-plus mr-2"></i>
                  Create Your First Project
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Project
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Testing Tool
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Assigned Users
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Last Run
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {filteredProjects?.map((project) => (
                    <tr key={project.id} className="hover:bg-gray-50" data-testid={`row-project-${project.id}`}>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="w-10 h-10 bg-primary bg-opacity-10 rounded-lg flex items-center justify-center mr-3">
                            <i className="fas fa-project-diagram text-primary"></i>
                          </div>
                          <div>
                            <div className="text-sm font-medium text-gray-900" data-testid={`text-project-name-${project.id}`}>
                              {project.name}
                            </div>
                            <div className="text-sm text-gray-500" data-testid={`text-project-description-${project.id}`}>
                              {project.description || 'No description'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center space-x-2">
                          <div className={`w-6 h-6 ${getTestingToolColor(project.testingTool)} rounded flex items-center justify-center`}>
                            <i className={`${getTestingToolIcon(project.testingTool)} text-xs`}></i>
                          </div>
                          <span className="text-sm text-gray-900 capitalize" data-testid={`text-testing-tool-${project.id}`}>
                            {project.testingTool}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center space-x-2">
                          <div className="flex -space-x-2">
                            {project.assignments.slice(0, 3).map((assignment, index) => (
                              <div
                                key={assignment.id}
                                className="w-6 h-6 bg-blue-500 rounded-full border border-white flex items-center justify-center"
                              >
                                <span className="text-xs text-white font-medium">
                                  {assignment.user.firstName?.[0] || assignment.user.email?.[0] || 'U'}
                                  {assignment.user.lastName?.[0] || ''}
                                </span>
                              </div>
                            ))}
                            {project.assignments.length > 3 && (
                              <div className="w-6 h-6 bg-green-500 rounded-full border border-white flex items-center justify-center">
                                <span className="text-xs text-white">+{project.assignments.length - 3}</span>
                              </div>
                            )}
                          </div>
                          <span className="text-sm text-gray-500" data-testid={`text-user-count-${project.id}`}>
                            {project.assignments.length} {project.assignments.length === 1 ? 'user' : 'users'}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500" data-testid={`text-last-run-${project.id}`}>
                        {project.lastExecution?.startedAt 
                          ? new Date(project.lastExecution.startedAt).toLocaleDateString()
                          : 'Never'
                        }
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span 
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(project.status || 'draft')}`}
                          data-testid={`badge-status-${project.id}`}
                        >
                          <div className={`w-1.5 h-1.5 ${project.status === 'active' ? 'bg-success' : project.status === 'draft' ? 'bg-warning' : 'bg-gray-400'} rounded-full mr-1.5`}></div>
                          {(project.status || 'draft').charAt(0).toUpperCase() + (project.status || 'draft').slice(1)}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex items-center justify-end space-x-2">
                          <button 
                            className="text-gray-400 hover:text-gray-600" 
                            title="View"
                            data-testid={`button-view-${project.id}`}
                          >
                            <i className="fas fa-eye"></i>
                          </button>
                          <button 
                            className="text-gray-400 hover:text-primary" 
                            title="Edit"
                            data-testid={`button-edit-${project.id}`}
                          >
                            <i className="fas fa-edit"></i>
                          </button>
                          <button 
                            className="text-gray-400 hover:text-error" 
                            title="Delete"
                            onClick={() => handleDeleteProject(project.id)}
                            disabled={deleteProjectMutation.isPending}
                            data-testid={`button-delete-${project.id}`}
                          >
                            <i className="fas fa-trash"></i>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {filteredProjects && filteredProjects.length > 0 && (
            <div className="px-6 py-4 border-t border-gray-200">
              <div className="flex items-center justify-between">
                <p className="text-sm text-gray-700">
                  Showing <span className="font-medium">1</span> to{" "}
                  <span className="font-medium">{filteredProjects.length}</span> of{" "}
                  <span className="font-medium">{filteredProjects.length}</span> results
                </p>
                <div className="flex items-center space-x-2">
                  <Button variant="outline" size="sm" disabled data-testid="button-previous">
                    Previous
                  </Button>
                  <Button size="sm" className="bg-primary text-white" data-testid="button-page-1">
                    1
                  </Button>
                  <Button variant="outline" size="sm" disabled data-testid="button-next">
                    Next
                  </Button>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <CreateProjectModal 
        open={showCreateModal} 
        onClose={() => setShowCreateModal(false)} 
      />
    </>
  );
}
