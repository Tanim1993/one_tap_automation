import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { insertProjectSchema } from "@shared/schema";
import { z } from "zod";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Checkbox } from "@/components/ui/checkbox";
import FileUpload from "@/components/ui/file-upload";
import type { User } from "@shared/schema";

interface CreateProjectModalProps {
  open: boolean;
  onClose: () => void;
}

const formSchema = insertProjectSchema.omit({
  createdBy: true,
}).extend({
  assignedUsers: z.array(z.string()).optional(),
});

export default function CreateProjectModal({ open, onClose }: CreateProjectModalProps) {
  const [configFile, setConfigFile] = useState<File | null>(null);
  const [envFile, setEnvFile] = useState<File | null>(null);
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const { toast } = useToast();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      description: "",
      testingTool: "postman" as const,
      status: "draft" as const,
    },
  });

  const { data: users } = useQuery<User[]>({
    queryKey: ["/api/admin/users"],
    enabled: open,
    retry: false,
  });

  const createProjectMutation = useMutation({
    mutationFn: async (data: z.infer<typeof formSchema>) => {
      const formData = new FormData();
      
      // Add form fields
      Object.entries(data).forEach(([key, value]) => {
        if (key !== 'assignedUsers' && value !== undefined && value !== null) {
          formData.append(key, String(value));
        }
      });

      // Add assigned users
      if (selectedUsers.length > 0) {
        formData.append('assignedUsers', JSON.stringify(selectedUsers));
      }

      // Add files
      if (configFile) {
        formData.append('configuration', configFile);
      }
      if (envFile) {
        formData.append('environment', envFile);
      }

      const response = await fetch('/api/admin/projects', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });

      if (!response.ok) {
        const error = await response.text();
        console.error('Server response error:', error);
        throw new Error(error || 'Failed to create project');
      }

      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Project created successfully",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/projects"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/stats"] });
      handleClose();
    },
    onError: (error) => {
      console.error('Project creation error:', error);
      toast({
        title: "Error", 
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleClose = () => {
    form.reset();
    setConfigFile(null);
    setEnvFile(null);
    setSelectedUsers([]);
    onClose();
  };

  const handleUserToggle = (userId: string, checked: boolean) => {
    if (checked) {
      setSelectedUsers([...selectedUsers, userId]);
    } else {
      setSelectedUsers(selectedUsers.filter(id => id !== userId));
    }
  };

  const onSubmit = (data: z.infer<typeof formSchema>) => {
    console.log('Form submitted with data:', data);
    console.log('Selected users:', selectedUsers);
    console.log('Config file:', configFile);
    console.log('Env file:', envFile);
    createProjectMutation.mutate(data);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold text-gray-900">
            Create New Project
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={(e) => {
            e.preventDefault();
            console.log('Form submit event triggered');
            console.log('Form errors:', form.formState.errors);
            form.handleSubmit(onSubmit)(e);
          }} className="space-y-6">
            {/* Step 1: Basic Information */}
            <div className="space-y-6">
              <div className="flex items-center space-x-4 mb-6">
                <div className="flex items-center justify-center w-8 h-8 bg-primary text-white rounded-full text-sm font-semibold">
                  1
                </div>
                <h3 className="text-lg font-medium text-gray-900">Basic Information</h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Project Name</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="Enter project name" 
                          {...field} 
                          data-testid="input-project-name"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="testingTool"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Testing Tool</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-testing-tool">
                            <SelectValue placeholder="Select testing tool" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="postman">Postman (Newman)</SelectItem>
                          <SelectItem value="playwright">Playwright</SelectItem>
                          <SelectItem value="selenium">Selenium</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="md:col-span-2">
                  <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Description</FormLabel>
                        <FormControl>
                          <Textarea 
                            rows={3} 
                            placeholder="Brief description of the project" 
                            {...field}
                            value={field.value || ""}
                            data-testid="textarea-project-description"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>
            </div>

            {/* Step 2: File Upload */}
            <div className="border-t border-gray-200 pt-6">
              <div className="flex items-center space-x-4 mb-6">
                <div className="flex items-center justify-center w-8 h-8 bg-gray-300 text-gray-600 rounded-full text-sm font-semibold">
                  2
                </div>
                <h3 className="text-lg font-medium text-gray-900">Configuration Files</h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Test Configuration (JSON)
                  </label>
                  <FileUpload
                    onFileSelect={setConfigFile}
                    selectedFile={configFile}
                    accept=".json"
                    maxSize={10}
                    description="Supports .json files up to 10MB"
                    data-testid="upload-configuration"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Environment Variables
                  </label>
                  <FileUpload
                    onFileSelect={setEnvFile}
                    selectedFile={envFile}
                    accept=".env,.json"
                    maxSize={5}
                    description="Supports .env, .json files up to 5MB"
                    data-testid="upload-environment"
                  />
                </div>
              </div>
            </div>

            {/* Step 3: User Assignment */}
            <div className="border-t border-gray-200 pt-6">
              <div className="flex items-center space-x-4 mb-6">
                <div className="flex items-center justify-center w-8 h-8 bg-gray-300 text-gray-600 rounded-full text-sm font-semibold">
                  3
                </div>
                <h3 className="text-lg font-medium text-gray-900">User Assignment</h3>
              </div>

              <div className="space-y-4">
                <Input
                  type="text"
                  placeholder="Search users..."
                  className="w-full pl-10"
                  data-testid="input-search-users"
                />
                <div className="relative">
                  <i className="fas fa-search absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400"></i>
                </div>

                <div className="border border-gray-200 rounded-lg max-h-64 overflow-y-auto">
                  {users?.filter(user => user.role === 'user').map((user) => (
                    <div
                      key={user.id}
                      className="flex items-center justify-between p-3 border-b border-gray-100 last:border-b-0 hover:bg-gray-50"
                    >
                      <div className="flex items-center space-x-3">
                        <Checkbox
                          checked={selectedUsers.includes(user.id)}
                          onCheckedChange={(checked) => handleUserToggle(user.id, checked as boolean)}
                          data-testid={`checkbox-user-${user.id}`}
                        />
                        <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center">
                          <span className="text-xs text-white font-medium">
                            {user.firstName?.[0] || user.email?.[0] || 'U'}
                            {user.lastName?.[0] || ''}
                          </span>
                        </div>
                        <div>
                          <p className="text-sm font-medium text-gray-900">
                            {user.firstName && user.lastName 
                              ? `${user.firstName} ${user.lastName}`
                              : user.email
                            }
                          </p>
                          <p className="text-xs text-gray-500">{user.email}</p>
                        </div>
                      </div>
                      <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-success">
                        {user.role || 'User'}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="text-sm text-gray-600">
                  <span className="font-medium" data-testid="text-selected-users-count">
                    {selectedUsers.length}
                  </span> users selected
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between pt-6 border-t border-gray-200">
              <Button 
                type="button" 
                variant="ghost" 
                onClick={handleClose}
                data-testid="button-cancel"
              >
                Cancel
              </Button>
              <div className="flex items-center space-x-3">
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => {
                    form.setValue('status', 'draft');
                    form.handleSubmit(onSubmit)();
                  }}
                  disabled={createProjectMutation.isPending}
                  data-testid="button-save-draft"
                >
                  Save as Draft
                </Button>
                <Button 
                  type="submit" 
                  className="bg-primary hover:bg-blue-600"
                  disabled={createProjectMutation.isPending}
                  onClick={() => form.setValue('status', 'active')}
                  data-testid="button-create-project"
                >
                  {createProjectMutation.isPending ? 'Creating...' : 'Create Project'}
                </Button>
              </div>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
