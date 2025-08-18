import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface EnvironmentDialogProps {
  isOpen: boolean;
  onClose: () => void;
  project?: any;
}

export function EnvironmentDialog({ isOpen, onClose, project }: EnvironmentDialogProps) {
  // Extract environment variables from project configuration
  const environmentVars = project?.environment || {};
  const envKeys = Object.keys(environmentVars);

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-3">
            <i className="fas fa-cog text-blue-600"></i>
            <span>Environment Configuration</span>
            <Badge variant="outline">{project?.name || 'Project'}</Badge>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Environment Variables */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center space-x-2">
                <i className="fas fa-key text-green-600"></i>
                <span>Environment Variables</span>
                <Badge variant="secondary">{envKeys.length} variables</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {envKeys.length > 0 ? (
                <div className="space-y-3">
                  {envKeys.map((key) => (
                    <div key={key} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div className="flex items-center space-x-3">
                        <Badge variant="outline" className="font-mono">
                          {key}
                        </Badge>
                        <span className="text-sm text-gray-600">
                          {environmentVars[key] ? 
                            `${String(environmentVars[key]).substring(0, 20)}${String(environmentVars[key]).length > 20 ? '...' : ''}` : 
                            'No value set'
                          }
                        </span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Badge 
                          variant={environmentVars[key] ? "default" : "destructive"}
                          className="text-xs"
                        >
                          {environmentVars[key] ? "Set" : "Empty"}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <i className="fas fa-inbox text-3xl mb-3"></i>
                  <p className="text-lg font-medium mb-2">No Environment Variables</p>
                  <p className="text-sm">This project doesn't have any environment variables configured.</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Project Configuration Summary */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center space-x-2">
                <i className="fas fa-info-circle text-blue-600"></i>
                <span>Project Configuration</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <div className="text-sm font-medium text-gray-700">Testing Tool</div>
                  <Badge variant="outline" className="capitalize">
                    <i className={`fas ${project?.testingTool === 'postman' ? 'fa-file-alt' : 'fa-code'} mr-2`}></i>
                    {project?.testingTool || 'Unknown'}
                  </Badge>
                </div>
                <div className="space-y-2">
                  <div className="text-sm font-medium text-gray-700">Status</div>
                  <Badge variant={project?.status === 'active' ? 'default' : 'secondary'}>
                    {project?.status || 'Unknown'}
                  </Badge>
                </div>
                <div className="space-y-2">
                  <div className="text-sm font-medium text-gray-700">Created</div>
                  <div className="text-sm text-gray-600">
                    {project?.createdAt ? new Date(project.createdAt).toLocaleDateString() : 'Unknown'}
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="text-sm font-medium text-gray-700">Last Updated</div>
                  <div className="text-sm text-gray-600">
                    {project?.updatedAt ? new Date(project.updatedAt).toLocaleDateString() : 'Unknown'}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Collection Info */}
          {project?.configuration && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center space-x-2">
                  <i className="fas fa-folder text-purple-600"></i>
                  <span>Test Collection</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div>
                    <div className="text-sm font-medium text-gray-700 mb-1">Collection Name</div>
                    <div className="text-sm text-gray-900">{project.configuration?.info?.name || 'Unnamed Collection'}</div>
                  </div>
                  <div>
                    <div className="text-sm font-medium text-gray-700 mb-1">Description</div>
                    <div className="text-sm text-gray-600">{project.configuration?.info?.description || 'No description provided'}</div>
                  </div>
                  <div>
                    <div className="text-sm font-medium text-gray-700 mb-1">Total Tests</div>
                    <Badge variant="outline">
                      {project.configuration?.item?.length || 0} test items
                    </Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="flex justify-end space-x-3 pt-4 border-t">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button onClick={onClose}>
            <i className="fas fa-check mr-2"></i>
            Done
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}