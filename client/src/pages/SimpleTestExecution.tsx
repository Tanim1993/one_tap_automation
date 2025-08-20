import { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";

// Advanced loading component with animations
const LoadingStates = ({ stage, currentStep }: { stage: string; currentStep?: string }) => (
  <Card>
    <CardContent className="text-center py-12">
      <div className="flex flex-col items-center space-y-6">
        {/* Main spinner */}
        <div className="relative">
          <div className="w-20 h-20 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin"></div>
          <div className="absolute inset-0 w-20 h-20 border-4 border-transparent border-r-purple-600 rounded-full animate-spin" style={{ animationDirection: 'reverse', animationDuration: '1.5s' }}></div>
        </div>
        
        {/* Animated dots */}
        <div className="flex space-x-2">
          <div className="w-3 h-3 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
          <div className="w-3 h-3 bg-purple-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
          <div className="w-3 h-3 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
        </div>
        
        {/* Status messages */}
        <div className="space-y-3">
          <h3 className="text-xl font-semibold text-gray-800">
            🧪 Running Tests
          </h3>
          <p className="text-lg font-medium text-blue-600 animate-pulse">
            {currentStep || "Executing Newman test collection..."}
          </p>
          <p className="text-sm text-gray-500 max-w-md">
            We're running your test collection and generating a detailed report. 
            This may take a few moments depending on the number of tests.
          </p>
          
          {/* Progress animation */}
          <div className="w-64 bg-gray-200 rounded-full h-2 mt-4">
            <div className="bg-gradient-to-r from-blue-500 to-purple-600 h-2 rounded-full animate-pulse" style={{ width: '70%' }}></div>
          </div>
        </div>
      </div>
    </CardContent>
  </Card>
);

export default function SimpleTestExecution({ params }: { params: { projectId: string } }) {
  const projectId = params.projectId;
  const [isExecuting, setIsExecuting] = useState(false);
  const [htmlReport, setHtmlReport] = useState<string>("");
  const [showCachedResults, setShowCachedResults] = useState(false);
  const [showRunConfiguration, setShowRunConfiguration] = useState(false);
  const [showTestList, setShowTestList] = useState(false);
  const [iterations, setIterations] = useState(1);
  const [timeDelay, setTimeDelay] = useState(0);
  const [selectedTests, setSelectedTests] = useState<Set<number>>(new Set());
  const [selectAll, setSelectAll] = useState(false);
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set());
  const { toast } = useToast();

  // Get project details with proper error handling
  const { data: project, isLoading: projectLoading } = useQuery({
    queryKey: [`/api/user/projects/${projectId}`],
    enabled: !!projectId,
    retry: false,
  });

  // Get project tests with proper error handling
  const { data: projectTests, isLoading: testsLoading } = useQuery({
    queryKey: [`/api/user/projects/${projectId}/tests`],
    enabled: !!projectId,
    retry: false,
  });

  // Execute test mutation
  const executeMutation = useMutation({
    mutationFn: async () => {
      const testsToRun = selectedTests.size > 0 ? Array.from(selectedTests) : null;
      return apiRequest(`/api/user/projects/${projectId}/execute`, 'POST', {
        iterations,
        delayRequest: timeDelay,
        selectedTests: testsToRun
      });
    },
    onSuccess: (execution) => {
      toast({
        title: "Tests Started",
        description: "Your test execution has been queued successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Execution Failed",
        description: error.message || "Failed to start test execution.",
        variant: "destructive",
      });
      setIsExecuting(false);
    },
  });

  // Handle test selection
  const handleTestSelection = (testIndex: number) => {
    setSelectedTests(prev => {
      const newSet = new Set(prev);
      if (newSet.has(testIndex)) {
        newSet.delete(testIndex);
      } else {
        newSet.add(testIndex);
      }
      return newSet;
    });
  };

  // Handle select all / unselect all
  const handleSelectAll = () => {
    if (selectAll) {
      setSelectedTests(new Set());
      setSelectAll(false);
    } else {
      if (projectTests && Array.isArray(projectTests)) {
        setSelectedTests(new Set(projectTests.map((test, index) => index)));
        setSelectAll(true);
      }
    }
  };

  // Update selectAll state when selectedTests changes
  useEffect(() => {
    if (projectTests && Array.isArray(projectTests)) {
      setSelectAll(selectedTests.size === projectTests.length && projectTests.length > 0);
    }
  }, [selectedTests, projectTests]);

  // Group tests by folder
  const groupedTests = useMemo(() => {
    if (!projectTests || !Array.isArray(projectTests)) return {};
    
    const groups: { [key: string]: Array<{ test: any; index: number }> } = {};
    
    projectTests.forEach((test, index) => {
      const folder = test.folder || 'Ungrouped Tests';
      if (!groups[folder]) {
        groups[folder] = [];
      }
      groups[folder].push({ test, index });
    });
    
    return groups;
  }, [projectTests]);

  // Handle folder selection
  const handleFolderSelection = (folderName: string) => {
    const folderTests = groupedTests[folderName];
    if (!folderTests) return;

    const folderIndices = folderTests.map(item => item.index);
    const allSelected = folderIndices.every(index => selectedTests.has(index));

    setSelectedTests(prev => {
      const newSet = new Set(prev);
      if (allSelected) {
        // Unselect all in folder
        folderIndices.forEach(index => newSet.delete(index));
      } else {
        // Select all in folder
        folderIndices.forEach(index => newSet.add(index));
      }
      return newSet;
    });
  };

  // Check if folder is fully selected
  const isFolderSelected = (folderName: string) => {
    const folderTests = groupedTests[folderName];
    if (!folderTests || folderTests.length === 0) return false;
    return folderTests.every(item => selectedTests.has(item.index));
  };

  // Check if folder is partially selected
  const isFolderPartiallySelected = (folderName: string) => {
    const folderTests = groupedTests[folderName];
    if (!folderTests || folderTests.length === 0) return false;
    const selectedCount = folderTests.filter(item => selectedTests.has(item.index)).length;
    return selectedCount > 0 && selectedCount < folderTests.length;
  };

  // Toggle folder expansion
  const toggleFolder = (folderName: string) => {
    setExpandedFolders(prev => {
      const newSet = new Set(prev);
      if (newSet.has(folderName)) {
        newSet.delete(folderName);
      } else {
        newSet.add(folderName);
      }
      return newSet;
    });
  };

  const handleRunTests = () => {
    setHtmlReport("");
    setIsExecuting(true);
    setShowCachedResults(false);
    setShowRunConfiguration(false);
    executeMutation.mutate();
  };

  const handleEnterProject = () => {
    setShowRunConfiguration(true);
  };

  const toggleTestList = () => {
    setShowTestList(!showTestList);
  };

  if (projectLoading) {
    return <LoadingStates stage="loading" currentStep="Loading project details..." />;
  }

  return (
    <div className="min-h-screen bg-gray-50 flex">
      <div className="flex-1 p-6" style={{ 
        width: showTestList ? `${100 - 33}%` : '100%',
        transition: 'width 0.3s ease-in-out'
      }}>
        {/* Step 1: Project Overview */}
        {!showRunConfiguration && !isExecuting && !htmlReport && (
          <Card className="text-center py-8">
            <CardHeader>
              <div className="flex items-center justify-center space-x-2 mb-6">
                <div className="w-12 h-12 bg-gradient-to-r from-blue-500 to-purple-600 rounded-full flex items-center justify-center">
                  <i className="fas fa-flask text-white text-xl"></i>
                </div>
                <div>
                  <CardTitle className="text-2xl">{project?.name || 'Loading...'}</CardTitle>
                  <p className="text-gray-600 text-sm">{project?.description || 'Test Project'}</p>
                </div>
              </div>
              
              <div className="flex justify-center items-center space-x-4 mb-8">
                <Badge variant="outline" className="flex items-center space-x-2 px-4 py-2 cursor-pointer hover:bg-blue-50 hover:border-blue-300 transition-colors" onClick={() => setShowTestList(!showTestList)}>
                  <i className="fas fa-database"></i>
                  <span>{Array.isArray(projectTests) ? projectTests.length : 0} Tests Available</span>
                  <i className={`fas ${showTestList ? 'fa-chevron-up' : 'fa-chevron-down'} ml-1`}></i>
                </Badge>
              </div>
              
              <Button onClick={handleEnterProject} size="lg" className="bg-gradient-to-r from-green-500 to-blue-600 hover:from-green-600 hover:to-blue-700 text-white px-12 py-4 text-xl">
                <i className="fas fa-arrow-right mr-3"></i>
                Enter Project
              </Button>
            </CardHeader>
          </Card>
        )}

        {/* Step 2: Run Configuration */}
        {showRunConfiguration && !isExecuting && !htmlReport && (
          <Card className="text-center py-8">
            <CardHeader>
              <CardTitle className="text-2xl mb-6">⚙️ Test Configuration</CardTitle>
              
              {/* Test Selection */}
              <div className="max-w-md mx-auto mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-2">Test Selection</label>
                <div className="flex items-center justify-between p-3 border border-gray-300 rounded-lg bg-gray-50">
                  <div className="flex items-center space-x-3">
                    <input
                      type="checkbox"
                      checked={selectAll}
                      onChange={handleSelectAll}
                      className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                      data-testid="checkbox-select-all"
                    />
                    <span className="text-sm font-medium">
                      {selectAll ? 'Unselect All Tests' : 'Select All Tests'}
                    </span>
                  </div>
                  <Badge variant="secondary" className="px-2 py-1">
                    {selectedTests.size} of {projectTests?.length || 0} selected
                  </Badge>
                </div>
                <p className="text-xs text-gray-600 mt-1">
                  {selectedTests.size > 0 
                    ? `${selectedTests.size} selected tests will be executed. Click the tests badge above to see and modify your selection.`
                    : 'All tests will be executed when none are specifically selected.'
                  }
                </p>
              </div>

              <div className="grid grid-cols-2 gap-6 max-w-md mx-auto mb-8">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Iterations</label>
                  <select value={iterations} onChange={(e) => setIterations(Number(e.target.value))} className="w-full p-3 border border-gray-300 rounded-lg">
                    <option value={1}>1</option>
                    <option value={2}>2</option>
                    <option value={3}>3</option>
                    <option value={5}>5</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Delay (ms)</label>
                  <select value={timeDelay} onChange={(e) => setTimeDelay(Number(e.target.value))} className="w-full p-3 border border-gray-300 rounded-lg">
                    <option value={0}>0ms</option>
                    <option value={500}>500ms</option>
                    <option value={1000}>1000ms</option>
                    <option value={2000}>2000ms</option>
                  </select>
                </div>
              </div>
              
              <div className="flex justify-center space-x-4">
                <Button onClick={() => setShowRunConfiguration(false)} variant="outline" size="lg" className="px-8 py-3">
                  <i className="fas fa-arrow-left mr-2"></i>
                  Back
                </Button>
                <Button onClick={handleRunTests} size="lg" className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white px-12 py-3">
                  <i className="fas fa-play mr-3"></i>
                  {selectedTests.size > 0 ? `Run ${selectedTests.size} Selected Test${selectedTests.size > 1 ? 's' : ''}` : `Run All ${projectTests?.length || 0} Tests`}
                </Button>
              </div>
            </CardHeader>
          </Card>
        )}

        {/* Step 3: Loading Animation */}
        {(isExecuting || executeMutation.isPending) && !htmlReport && (
          <LoadingStates stage="running" currentStep={`Executing ${iterations} iteration(s) with ${timeDelay}ms delay...`} />
        )}
      </div>

      {/* Test List Panel */}
      {showTestList && (
        <div className="w-1/3 bg-white border-l border-gray-200 h-screen sticky top-0 overflow-y-auto">
          <div className="p-4 border-b border-gray-200 bg-gray-50">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">📋 Test Collection ({projectTests?.length || 0})</h3>
              <Button onClick={toggleTestList} variant="ghost" size="sm">
                <i className="fas fa-times"></i>
              </Button>
            </div>

            {/* Select All Controls */}
            <div className="bg-white border border-gray-200 rounded-lg p-3 mb-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <input
                    type="checkbox"
                    checked={selectAll}
                    onChange={handleSelectAll}
                    className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                  />
                  <span className="text-sm font-medium text-gray-700">
                    {selectAll ? 'Unselect All' : 'Select All'}
                  </span>
                </div>
                <Badge variant="secondary" className="px-2 py-1">
                  {selectedTests.size} of {projectTests?.length || 0} selected
                </Badge>
              </div>
            </div>
          </div>

          <div className="p-4 space-y-2">
            {testsLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map(i => (
                  <div key={i} className="animate-pulse">
                    <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                    <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                  </div>
                ))}
              </div>
            ) : (
              /* Folder-based Test List */
              Object.entries(groupedTests).map(([folderName, folderTests]) => {
                const isExpanded = expandedFolders.has(folderName);
                const isSelected = isFolderSelected(folderName);
                const isPartiallySelected = isFolderPartiallySelected(folderName);

                return (
                  <div key={folderName} className="border border-gray-200 rounded-lg overflow-hidden">
                    {/* Folder Header */}
                    <div className="bg-gray-50 border-b border-gray-200 p-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            ref={(el) => {
                              if (el) el.indeterminate = isPartiallySelected && !isSelected;
                            }}
                            onChange={() => handleFolderSelection(folderName)}
                            className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                          />
                          <button
                            onClick={() => toggleFolder(folderName)}
                            className="flex items-center space-x-2 text-left"
                          >
                            <i className={`fas ${isExpanded ? 'fa-chevron-down' : 'fa-chevron-right'} text-gray-400`}></i>
                            <i className="fas fa-folder text-blue-500"></i>
                            <span className="font-medium text-gray-700">{folderName}</span>
                          </button>
                        </div>
                        <Badge variant="outline" className="text-xs">
                          {folderTests.filter(item => selectedTests.has(item.index)).length} / {folderTests.length}
                        </Badge>
                      </div>
                    </div>

                    {/* Folder Contents */}
                    {isExpanded && (
                      <div className="bg-white">
                        {folderTests.map(({ test, index }) => (
                          <div key={test.id} className="border-b border-gray-100 last:border-b-0 p-3 hover:bg-gray-50">
                            <div className="flex items-start justify-between">
                              <div className="flex items-center space-x-2">
                                <input
                                  type="checkbox"
                                  checked={selectedTests.has(index)}
                                  onChange={() => handleTestSelection(index)}
                                  className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                                />
                                <div className="flex-1">
                                  <div className="flex items-center space-x-2 mb-1">
                                    <span className="text-xs bg-gray-100 text-gray-700 px-2 py-1 rounded font-mono">
                                      #{index + 1}
                                    </span>
                                    <span className={`text-xs px-2 py-1 rounded font-medium ${
                                      test.method === 'GET' ? 'bg-blue-100 text-blue-700' :
                                      test.method === 'POST' ? 'bg-green-100 text-green-700' :
                                      test.method === 'PUT' ? 'bg-yellow-100 text-yellow-700' :
                                      test.method === 'PATCH' ? 'bg-orange-100 text-orange-700' :
                                      test.method === 'DELETE' ? 'bg-red-100 text-red-700' :
                                      'bg-gray-100 text-gray-700'
                                    }`}>
                                      {test.method}
                                    </span>
                                  </div>
                                  <h4 className="text-sm font-medium text-gray-900 mb-1">
                                    {test.name}
                                  </h4>
                                  <p className="text-xs text-gray-600 font-mono bg-gray-50 px-2 py-1 rounded">
                                    {test.endpoint}
                                  </p>
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}