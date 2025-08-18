import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface TestTool {
  id: string;
  config: {
    name: string;
    command: string;
    fileExtensions: string[];
    configTemplate: any;
  };
}

export default function TestToolsIntegration() {
  const { user, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const [selectedTool, setSelectedTool] = useState<string>('');
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [isExecuteModalOpen, setIsExecuteModalOpen] = useState(false);
  const [toolConfig, setToolConfig] = useState<any>({});
  const [testFiles, setTestFiles] = useState<string[]>(['']);

  // Fetch available test tools
  const { data: testTools = [], isLoading: toolsLoading } = useQuery({
    queryKey: ['/api/test-tools'],
    enabled: !!user,
  });

  // Get specific tool configuration
  const { data: currentToolConfig, isLoading: configLoading } = useQuery({
    queryKey: ['/api/test-tools', selectedTool, 'config'],
    enabled: !!selectedTool,
  });

  // Execute test tool mutation
  const executeTestMutation = useMutation({
    mutationFn: async ({ toolId, config, files }: { toolId: string; config: any; files: string[] }) => {
      const response = await apiRequest('POST', `/api/test-tools/${toolId}/execute`, {
        config,
        files
      });
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Test Execution Complete",
        description: `Successfully executed ${data.results.length} tests`,
      });
      setIsExecuteModalOpen(false);
    },
    onError: (error: any) => {
      toast({
        title: "Test Execution Failed",
        description: error.message || "An error occurred during test execution",
        variant: "destructive",
      });
    },
  });

  const handleToolSelect = (toolId: string) => {
    setSelectedTool(toolId);
    const tool = testTools.find((t: TestTool) => t.id === toolId);
    if (tool) {
      setToolConfig(tool.config.configTemplate);
    }
  };

  const handleExecuteTest = () => {
    if (!selectedTool || testFiles.filter(f => f.trim()).length === 0) {
      toast({
        title: "Missing Configuration",
        description: "Please select a tool and provide test files",
        variant: "destructive",
      });
      return;
    }

    executeTestMutation.mutate({
      toolId: selectedTool,
      config: toolConfig,
      files: testFiles.filter(f => f.trim())
    });
  };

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
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Test Tool Integrations
          </h1>
          <p className="text-gray-600">
            Execute tests with various testing frameworks and tools
          </p>
        </div>

        <Tabs defaultValue="tools" className="space-y-6">
          <TabsList>
            <TabsTrigger value="tools" data-testid="tab-tools">
              <i className="fas fa-tools mr-2"></i>
              Available Tools
            </TabsTrigger>
            <TabsTrigger value="execute" data-testid="tab-execute">
              <i className="fas fa-play mr-2"></i>
              Execute Tests
            </TabsTrigger>
            <TabsTrigger value="history" data-testid="tab-history">
              <i className="fas fa-history mr-2"></i>
              Execution History
            </TabsTrigger>
          </TabsList>

          {/* Available Tools Tab */}
          <TabsContent value="tools">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {toolsLoading ? (
                [...Array(6)].map((_, i) => (
                  <div key={i} className="animate-pulse">
                    <Card>
                      <CardHeader>
                        <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                        <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                      </CardHeader>
                      <CardContent>
                        <div className="h-3 bg-gray-200 rounded"></div>
                      </CardContent>
                    </Card>
                  </div>
                ))
              ) : (
                testTools.map((tool: TestTool) => (
                  <Card 
                    key={tool.id}
                    className={`cursor-pointer transition-all ${
                      selectedTool === tool.id 
                        ? 'ring-2 ring-blue-500 bg-blue-50' 
                        : 'hover:shadow-lg'
                    }`}
                    onClick={() => handleToolSelect(tool.id)}
                    data-testid={`tool-${tool.id}`}
                  >
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <CardTitle className="text-lg flex items-center space-x-2">
                          <i className={`fas ${tool.id === 'postman' ? 'fa-file-alt' : 
                                                tool.id === 'playwright' ? 'fa-theater-masks' :
                                                tool.id === 'selenium' ? 'fa-spider' :
                                                tool.id === 'cypress' ? 'fa-tree' :
                                                tool.id === 'jest' ? 'fa-vial' :
                                                tool.id === 'k6' ? 'fa-gauge-high' : 'fa-code'}`}></i>
                          <span>{tool.config.name}</span>
                        </CardTitle>
                        {selectedTool === tool.id && (
                          <i className="fas fa-check-circle text-blue-500"></i>
                        )}
                      </div>
                      <CardDescription>
                        {tool.id === 'postman' && 'API testing with Postman collections'}
                        {tool.id === 'playwright' && 'Modern end-to-end testing'}
                        {tool.id === 'selenium' && 'Web application testing'}
                        {tool.id === 'cypress' && 'Fast, reliable testing for web apps'}
                        {tool.id === 'jest' && 'JavaScript testing framework'}
                        {tool.id === 'k6' && 'Load testing for APIs'}
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        <div className="flex flex-wrap gap-1">
                          {tool.config.fileExtensions.map((ext, idx) => (
                            <Badge key={idx} variant="outline" className="text-xs">
                              {ext}
                            </Badge>
                          ))}
                        </div>
                        <div className="text-sm text-gray-600">
                          Command: <code className="bg-gray-100 px-1 rounded text-xs">
                            {tool.config.command}
                          </code>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          </TabsContent>

          {/* Execute Tests Tab */}
          <TabsContent value="execute" className="space-y-6">
            {!selectedTool ? (
              <Card>
                <CardContent className="text-center py-12">
                  <i className="fas fa-hand-pointer text-gray-400 text-4xl mb-4"></i>
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">
                    Select a Test Tool
                  </h3>
                  <p className="text-gray-600">
                    Choose a testing tool from the "Available Tools" tab to get started
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-6">
                {/* Tool Configuration */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2">
                      <i className="fas fa-cog text-blue-600"></i>
                      <span>Configuration for {testTools.find((t: TestTool) => t.id === selectedTool)?.config.name}</span>
                    </CardTitle>
                    <CardDescription>
                      Configure the test execution parameters
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {selectedTool === 'postman' && (
                      <>
                        <div>
                          <Label htmlFor="timeout">Timeout (ms)</Label>
                          <Input
                            id="timeout"
                            type="number"
                            value={toolConfig.timeout || 30000}
                            onChange={(e) => setToolConfig({ ...toolConfig, timeout: parseInt(e.target.value) })}
                          />
                        </div>
                        <div>
                          <Label htmlFor="bail">Bail on First Failure</Label>
                          <Select 
                            value={toolConfig.bail ? 'true' : 'false'}
                            onValueChange={(value) => setToolConfig({ ...toolConfig, bail: value === 'true' })}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="true">Yes</SelectItem>
                              <SelectItem value="false">No</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </>
                    )}
                    
                    {selectedTool === 'playwright' && (
                      <>
                        <div>
                          <Label htmlFor="timeout">Test Timeout (ms)</Label>
                          <Input
                            id="timeout"
                            type="number"
                            value={toolConfig.timeout || 30000}
                            onChange={(e) => setToolConfig({ ...toolConfig, timeout: parseInt(e.target.value) })}
                          />
                        </div>
                        <div>
                          <Label htmlFor="headless">Headless Mode</Label>
                          <Select 
                            value={toolConfig.headless ? 'true' : 'false'}
                            onValueChange={(value) => setToolConfig({ ...toolConfig, headless: value === 'true' })}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="true">Yes</SelectItem>
                              <SelectItem value="false">No</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </>
                    )}

                    {/* Add more tool-specific configurations as needed */}
                  </CardContent>
                </Card>

                {/* Test Files */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2">
                      <i className="fas fa-file-code text-green-600"></i>
                      <span>Test Files</span>
                    </CardTitle>
                    <CardDescription>
                      Provide your test files or scripts
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {testFiles.map((file, index) => (
                      <div key={index} className="space-y-2">
                        <div className="flex items-center justify-between">
                          <Label htmlFor={`file-${index}`}>Test File {index + 1}</Label>
                          {testFiles.length > 1 && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setTestFiles(files => files.filter((_, i) => i !== index))}
                            >
                              <i className="fas fa-trash text-red-500"></i>
                            </Button>
                          )}
                        </div>
                        <Textarea
                          id={`file-${index}`}
                          placeholder={`Enter your test file content here... (${testTools.find((t: TestTool) => t.id === selectedTool)?.config.fileExtensions.join(', ')})`}
                          value={file}
                          onChange={(e) => {
                            const newFiles = [...testFiles];
                            newFiles[index] = e.target.value;
                            setTestFiles(newFiles);
                          }}
                          rows={8}
                        />
                      </div>
                    ))}
                    
                    <Button
                      variant="outline"
                      onClick={() => setTestFiles([...testFiles, ''])}
                      className="w-full"
                    >
                      <i className="fas fa-plus mr-2"></i>
                      Add Another File
                    </Button>
                  </CardContent>
                </Card>

                {/* Execute Button */}
                <div className="flex justify-end">
                  <Button
                    size="lg"
                    onClick={handleExecuteTest}
                    disabled={executeTestMutation.isPending || testFiles.filter(f => f.trim()).length === 0}
                    data-testid="execute-tests-btn"
                  >
                    {executeTestMutation.isPending ? (
                      <>
                        <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full mr-2"></div>
                        Executing...
                      </>
                    ) : (
                      <>
                        <i className="fas fa-play mr-2"></i>
                        Execute Tests
                      </>
                    )}
                  </Button>
                </div>
              </div>
            )}
          </TabsContent>

          {/* Execution History Tab */}
          <TabsContent value="history">
            <Card>
              <CardHeader>
                <CardTitle>Recent Test Executions</CardTitle>
                <CardDescription>
                  History of your custom test tool executions
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8">
                  <i className="fas fa-clock text-gray-400 text-4xl mb-4"></i>
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">
                    No Executions Yet
                  </h3>
                  <p className="text-gray-600">
                    Your test execution history will appear here
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}