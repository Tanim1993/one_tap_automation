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
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set(['root']));
  const [liveExecution, setLiveExecution] = useState<{
    isRunning: boolean;
    currentTestIndex: number;
    testStatuses: { [key: number]: 'running' | 'passed' | 'failed' | 'pending' };
  }>({
    isRunning: false,
    currentTestIndex: -1,
    testStatuses: {}
  });
  const [panelWidth, setPanelWidth] = useState(33); // Default 33% width
  const [selectedTest, setSelectedTest] = useState<any>(null);
  const [showConsole, setShowConsole] = useState(false);
  const [consoleMessages, setConsoleMessages] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState('request');
  const [isPaused, setIsPaused] = useState(false);
  const [singleTestRunning, setSingleTestRunning] = useState(false);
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

  // Get latest execution for cached results
  const { data: latestExecution, refetch: refetchLatestExecution } = useQuery({
    queryKey: [`/api/user/projects/${projectId}/latest-execution`],
    refetchInterval: (isExecuting && !liveExecution.isRunning) ? 3000 : false,
    enabled: !!projectId,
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
      
      // Start live execution simulation
      startLiveExecution();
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

  // Group tests by nested folder structure like Postman
  const groupedTests = useMemo(() => {
    if (!projectTests || !Array.isArray(projectTests)) return {};
    
    const groups: { [key: string]: Array<{ test: any; index: number }> } = {};
    
    projectTests.forEach((test, index) => {
      // Create nested folder structure like "TeleCash Automation Stage > User Onboard > Distributor Onboard & Pin Reset"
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

  // Live execution simulation - only run SELECTED tests
  const startLiveExecution = () => {
    const selectedTestIndices = Array.from(selectedTests);
    const testCount = selectedTestIndices.length > 0 ? selectedTestIndices.length : (Array.isArray(projectTests) ? projectTests.length : 0);
    
    setLiveExecution({
      isRunning: true,
      currentTestIndex: 0,
      testStatuses: {}
    });
    setConsoleMessages([`Starting execution of ${testCount} selected tests...`]);

    let currentPosition = 0;
    const testsToRun = selectedTestIndices.length > 0 ? selectedTestIndices : (Array.isArray(projectTests) ? projectTests.map((_, i) => i) : []);
    
    const interval = setInterval(() => {
      if (isPaused) return;

      const currentTestIndex = testsToRun[currentPosition];
      if (currentTestIndex === undefined) return;
      
      setLiveExecution(prev => ({
        ...prev,
        currentTestIndex: currentTestIndex,
        testStatuses: {
          ...prev.testStatuses,
          [currentTestIndex]: 'running'
        }
      }));

      setConsoleMessages(prev => [...prev, `Running test #${currentTestIndex + 1}: ${Array.isArray(projectTests) ? projectTests[currentTestIndex]?.name || 'Unknown' : 'Unknown'}...`]);

      // REMOVED ALL DUMMY DATA - Execute real Newman test instead
      setTimeout(async () => {
        if (isPaused) return;
        
        try {
          // Execute REAL test via Newman API with authentication
          const realTestResponse = await fetch(`/api/user/projects/${projectId}/run-single-test`, {
            method: 'POST',
            headers: { 
              'Content-Type': 'application/json'
            },
            credentials: 'include',
            body: JSON.stringify({ 
              testIndex: currentTestIndex,
              iterations: 1,
              delay: 0
            })
          });
          
          const realResult = await realTestResponse.json();
          const success = realResult.success !== false;
          
          setLiveExecution(prev => ({
            ...prev,
            testStatuses: {
              ...prev.testStatuses,
              [currentTestIndex]: success ? 'passed' : 'failed'
            }
          }));

          setConsoleMessages(prev => [...prev, `Test #${currentTestIndex + 1} ${success ? 'PASSED' : 'FAILED'} - Real TeleCash API execution`]);
        } catch (error) {
          setLiveExecution(prev => ({
            ...prev,
            testStatuses: {
              ...prev.testStatuses,
              [currentTestIndex]: 'failed'
            }
          }));
          setConsoleMessages(prev => [...prev, `Test #${currentTestIndex + 1} FAILED - Network error`]);
        }

        currentPosition++;
        if (currentPosition >= testsToRun.length) {
          clearInterval(interval);
          setLiveExecution(prev => ({ ...prev, isRunning: false }));
          setConsoleMessages(prev => [...prev, `Execution completed. Generating Newman report...`]);
          
          // Generate actual Newman report after execution
          setTimeout(async () => {
            try {
              const response = await fetch(`/api/user/projects/${projectId}/latest-execution`);
              if (response.ok) {
                const execution = await response.json();
                if (execution && execution.htmlReport) {
                  setHtmlReport(execution.htmlReport);
                  setShowCachedResults(true);
                }
              }
            } catch (error) {
              console.error('Failed to fetch Newman report:', error);
            }
            setIsExecuting(false);
          }, 2000);
        }
      }, 1500 + Math.random() * 1500); // 1.5-3s per test
    }, timeDelay + 500);
  };

  const togglePause = () => {
    setIsPaused(!isPaused);
    setConsoleMessages(prev => [...prev, isPaused ? 'Execution resumed' : 'Execution paused']);
  };

  const stopTestExecution = () => {
    setLiveExecution({
      isRunning: false,
      currentTestIndex: -1,
      testStatuses: {}
    });
    setConsoleMessages(prev => [...prev, 'Execution stopped by user']);
    setIsExecuting(false);
  };

  // REAL single test execution - NO DUMMY DATA
  const handleRunSingleTest = async (test: any) => {
    setSingleTestRunning(true);
    setConsoleMessages(prev => [...prev, `Executing real TeleCash API test: ${test.name}`]);
    
    try {
      // Execute REAL Newman test for single test with authentication
      const response = await fetch(`/api/user/projects/${projectId}/run-single-test`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify({ 
          testIndex: test.index || 0,
          testName: test.name,
          iterations: 1,
          delay: 0
        })
      });
      
      const result = await response.json();
      const success = result.success !== false && response.ok;
      
      setConsoleMessages(prev => [...prev, `Real TeleCash test ${success ? 'PASSED' : 'FAILED'}: ${test.name} - ${result.message || 'Executed via Newman'}`]);
      
      toast({
        title: success ? "Test Passed" : "Test Failed",
        description: `${test.name} ${success ? 'completed successfully with real TeleCash API' : 'failed during real execution'}`,
        variant: success ? "default" : "destructive",
      });
    } catch (error) {
      setConsoleMessages(prev => [...prev, `Real test NETWORK ERROR: ${test.name} - ${error.message}`]);
      toast({
        title: "Test Error",
        description: `Failed to execute real test ${test.name}: ${error.message}`,
        variant: "destructive",
      });
    } finally {
      setSingleTestRunning(false);
    }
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
                  <CardTitle className="text-2xl">{(project as any)?.name || 'Loading...'}</CardTitle>
                  <p className="text-gray-600 text-sm">{(project as any)?.description || 'Test Project'}</p>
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
                    {selectedTests.size} of {Array.isArray(projectTests) ? projectTests.length : 0} selected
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
                  {selectedTests.size > 0 ? `Run ${selectedTests.size} Selected Test${selectedTests.size > 1 ? 's' : ''}` : `Run All ${Array.isArray(projectTests) ? projectTests.length : 0} Tests`}
                </Button>
              </div>
            </CardHeader>
          </Card>
        )}

        {/* Step 3: Loading Animation or Live Execution */}
        {(isExecuting || executeMutation.isPending) && !htmlReport && !liveExecution.isRunning && (
          <LoadingStates stage="running" currentStep={`Executing ${iterations} iteration(s) with ${timeDelay}ms delay...`} />
        )}

        {/* Step 3b: Live Execution with Pass/Fail Counter */}
        {liveExecution.isRunning && (
          <Card>
            <CardContent className="py-8">
              <div className="text-center space-y-6">
                <div className="flex justify-center items-center space-x-8">
                  <div className="flex items-center space-x-2">
                    <div className="w-4 h-4 bg-green-500 rounded-full"></div>
                    <span className="text-lg font-semibold text-green-600">
                      {Object.values(liveExecution.testStatuses).filter(s => s === 'passed').length} Passed
                    </span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="w-4 h-4 bg-red-500 rounded-full"></div>
                    <span className="text-lg font-semibold text-red-600">
                      {Object.values(liveExecution.testStatuses).filter(s => s === 'failed').length} Failed
                    </span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="w-4 h-4 bg-blue-500 rounded-full animate-pulse"></div>
                    <span className="text-lg font-semibold text-blue-600">
                      Test {liveExecution.currentTestIndex + 1} Running
                    </span>
                  </div>
                </div>

                <div className="flex justify-center space-x-4">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={togglePause}
                    className="text-blue-600 border-blue-300 hover:bg-blue-50"
                  >
                    <i className={`fas ${isPaused ? 'fa-play' : 'fa-pause'} mr-1`}></i>
                    {isPaused ? 'Resume' : 'Pause'}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={stopTestExecution}
                    className="text-red-600 border-red-300 hover:bg-red-50"
                  >
                    <i className="fas fa-stop mr-1"></i>
                    Stop
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Step 4: Newman HTML Report */}
        {htmlReport && showCachedResults && (
          <Card>
            <CardHeader className="py-2">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center space-x-2 text-lg">
                  <i className="fas fa-chart-bar text-green-600"></i>
                  <span>Newman Test Report</span>
                </CardTitle>
                <div className="flex items-center space-x-4">
                  <Badge variant="outline" className="flex items-center space-x-2">
                    <i className="fas fa-cog"></i>
                    <span>Iterations: {iterations}</span>
                  </Badge>
                  <Badge variant="outline" className="flex items-center space-x-2">
                    <i className="fas fa-clock"></i>
                    <span>Delay: {timeDelay}ms</span>
                  </Badge>
                  <Button 
                    onClick={() => {
                      const blob = new Blob([htmlReport], { type: 'text/html' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `newman-report-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.html`;
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                      URL.revokeObjectURL(url);
                    }}
                    variant="outline"
                    size="sm"
                    className="px-4 bg-green-50 hover:bg-green-100 border-green-200 text-green-700"
                  >
                    <i className="fas fa-download mr-2"></i>
                    Download Report
                  </Button>
                  <Button 
                    onClick={() => {
                      setShowCachedResults(false);
                      setShowRunConfiguration(true);
                      setHtmlReport("");
                    }}
                    variant="outline"
                    size="sm"
                    className="px-4"
                  >
                    <i className="fas fa-arrow-left mr-2"></i>
                    New Test Run
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div 
                className="w-full overflow-auto"
                style={{ height: '80vh', maxHeight: '800px' }}
                dangerouslySetInnerHTML={{ __html: htmlReport }}
              />
            </CardContent>
          </Card>
        )}
      </div>

      {/* Resizable Test List Panel */}
      {showTestList && (
        <div 
          className="bg-white border-l border-gray-200 h-screen sticky top-0 relative"
          style={{ width: `${panelWidth}%` }}
        >
          {/* Resize Handle */}
          <div 
            className="absolute left-0 top-0 w-1 h-full bg-gray-300 hover:bg-blue-500 cursor-col-resize transition-colors"
            onMouseDown={(e) => {
              const startX = e.clientX;
              const startWidth = panelWidth;
              
              const handleMouseMove = (e: MouseEvent) => {
                const diff = startX - e.clientX;
                const newWidth = Math.min(Math.max(startWidth + (diff / window.innerWidth) * 100, 20), 60);
                setPanelWidth(newWidth);
              };
              
              const handleMouseUp = () => {
                document.removeEventListener('mousemove', handleMouseMove);
                document.removeEventListener('mouseup', handleMouseUp);
              };
              
              document.addEventListener('mousemove', handleMouseMove);
              document.addEventListener('mouseup', handleMouseUp);
            }}
          >
            <div className="w-full h-full flex items-center justify-center">
              <div className="w-0.5 h-8 bg-gray-400 rounded"></div>
            </div>
          </div>
          <div className="p-4 border-b border-gray-200 bg-gray-50">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">📋 Test Collection ({Array.isArray(projectTests) ? projectTests.length : 0})</h3>
              <div className="flex items-center space-x-2">
                <Button
                  onClick={() => setShowConsole(!showConsole)}
                  variant="ghost"
                  size="sm"
                  className="text-gray-600"
                >
                  <i className="fas fa-terminal"></i>
                </Button>
                <Button onClick={toggleTestList} variant="ghost" size="sm">
                  <i className="fas fa-times"></i>
                </Button>
              </div>
            </div>

            {/* Live execution status */}
            {liveExecution.isRunning && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-3 h-3 bg-blue-500 rounded-full animate-pulse"></div>
                    <span className="text-sm font-medium text-blue-700">Live Execution</span>
                  </div>
                  <div className="flex items-center space-x-4">
                    <span className="text-xs text-green-600">
                      ✓ {Object.values(liveExecution.testStatuses).filter(s => s === 'passed').length}
                    </span>
                    <span className="text-xs text-red-600">
                      ✗ {Object.values(liveExecution.testStatuses).filter(s => s === 'failed').length}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={togglePause}
                      className="text-blue-600 border-blue-300 hover:bg-blue-50 text-xs px-2 py-1 h-6"
                    >
                      <i className={`fas ${isPaused ? 'fa-play' : 'fa-pause'} mr-1`}></i>
                      {isPaused ? 'Resume' : 'Pause'}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={stopTestExecution}
                      className="text-red-600 border-red-300 hover:bg-red-50 text-xs px-2 py-1 h-6"
                    >
                      <i className="fas fa-stop mr-1"></i>
                      Stop
                    </Button>
                  </div>
                </div>
              </div>
            )}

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
                  {selectedTests.size} of {Array.isArray(projectTests) ? projectTests.length : 0} selected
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
              /* Postman-style Nested Folder Structure */
              <div className="space-y-1">
                {/* Root Collection Header */}
                <div className="border border-gray-200 rounded-lg overflow-hidden">
                  <div className="bg-blue-50 border-b border-gray-200 p-3">
                    <div className="flex items-center space-x-3">
                      <button
                        onClick={() => toggleFolder('root')}
                        className="flex items-center space-x-2 text-left"
                      >
                        <i className={`fas ${expandedFolders.has('root') ? 'fa-chevron-down' : 'fa-chevron-right'} text-gray-400`}></i>
                        <i className="fas fa-folder-open text-blue-600"></i>
                        <span className="font-semibold text-blue-900">TeleCash Automation Stage</span>
                      </button>
                      <Badge variant="outline" className="text-xs bg-blue-100">
                        {Array.isArray(projectTests) ? projectTests.length : 0} tests
                      </Badge>
                    </div>
                  </div>

                  {/* Root Collection Content */}
                  {expandedFolders.has('root') && (
                    <div className="bg-white pl-6">
                      {Object.entries(groupedTests).map(([folderName, folderTests]) => {
                        const isExpanded = expandedFolders.has(folderName);
                        const isSelected = isFolderSelected(folderName);
                        const isPartiallySelected = isFolderPartiallySelected(folderName);

                        return (
                          <div key={folderName} className="border-l-2 border-gray-200">
                            {/* Sub-Folder Header */}
                            <div className="bg-gray-50 border-b border-gray-100 p-3">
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
                                    <i className="fas fa-folder text-amber-500"></i>
                                    <span className="font-medium text-gray-700">{folderName}</span>
                                  </button>
                                </div>
                                <Badge variant="outline" className="text-xs">
                                  {folderTests.filter(item => selectedTests.has(item.index)).length} / {folderTests.length}
                                </Badge>
                              </div>
                            </div>

                            {/* Sub-Folder Contents */}
                            {isExpanded && (
                              <div className="bg-white pl-4">
                                {folderTests.map(({ test, index }) => {
                                  const testStatus = liveExecution.testStatuses[index];
                                  const isCurrentTest = liveExecution.currentTestIndex === index;

                                  return (
                                    <div key={test.id} className={`border-b border-gray-100 last:border-b-0 p-3 transition-all duration-300 ${
                                      isCurrentTest ? 'bg-blue-50' : 
                                      testStatus === 'passed' ? 'bg-green-50' :
                                      testStatus === 'failed' ? 'bg-red-50' :
                                      'hover:bg-gray-50'
                                    }`}>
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
                                              {/* Live status indicator */}
                                              {testStatus === 'running' && (
                                                <span className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-blue-100 text-blue-800">
                                                  <i className="fas fa-sync-alt animate-spin mr-1"></i>
                                                  Running
                                                </span>
                                              )}
                                            </div>
                                            <h4 className="text-sm font-medium text-gray-900 mb-1">
                                              {test.name}
                                            </h4>
                                            <p className="text-xs text-gray-600 font-mono bg-gray-50 px-2 py-1 rounded">
                                              {test.endpoint}
                                            </p>
                                          </div>
                                        </div>
                                        <div className="flex items-center space-x-1 ml-2">
                                          {/* Status icon in upper right */}
                                          {testStatus === 'passed' && (
                                            <div className="w-6 h-6 bg-green-500 rounded-full flex items-center justify-center" title="Passed">
                                              <i className="fas fa-check text-white text-xs"></i>
                                            </div>
                                          )}
                                          {testStatus === 'failed' && (
                                            <div className="w-6 h-6 bg-red-500 rounded-full flex items-center justify-center" title="Failed">
                                              <i className="fas fa-times text-white text-xs"></i>
                                            </div>
                                          )}
                                          {testStatus === 'running' && (
                                            <div className="w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center" title="Running">
                                              <i className="fas fa-sync-alt animate-spin text-white text-xs"></i>
                                            </div>
                                          )}
                                          {!testStatus && (
                                            <span className="w-2 h-2 bg-gray-400 rounded-full" title="Pending"></span>
                                          )}
                                          {/* Expand to detailed view arrow */}
                                          <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => setSelectedTest(test)}
                                            className="w-6 h-6 p-0 text-gray-400 hover:text-gray-600 hover:bg-gray-100"
                                          >
                                            <i className="fas fa-chevron-right text-xs"></i>
                                          </Button>
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Console Panel */}
          {showConsole && (
            <div className="border-t border-gray-200 bg-gray-900 text-green-400 h-48 flex flex-col">
              <div className="flex items-center justify-between p-2 border-b border-gray-700">
                <div className="flex items-center space-x-2">
                  <i className="fas fa-terminal text-xs"></i>
                  <span className="text-xs font-medium">Console</span>
                </div>
                <div className="flex items-center space-x-2">
                  <Button
                    onClick={() => setConsoleMessages([])}
                    variant="ghost"
                    size="sm"
                    className="text-gray-400 hover:text-green-400 text-xs px-2 py-1 h-6"
                  >
                    <i className="fas fa-trash mr-1"></i>
                    Clear
                  </Button>
                  <Button
                    onClick={() => setShowConsole(false)}
                    variant="ghost"
                    size="sm"
                    className="text-gray-400 hover:text-green-400 text-xs px-2 py-1 h-6"
                  >
                    <i className="fas fa-times"></i>
                  </Button>
                </div>
              </div>
              <div className="flex-1 overflow-y-auto p-2 text-xs font-mono space-y-1">
                {consoleMessages.map((message, index) => (
                  <div key={index} className="flex items-start space-x-2">
                    <span className="text-gray-500">[{new Date().toLocaleTimeString()}]</span>
                    <span>{message}</span>
                  </div>
                ))}
                {consoleMessages.length === 0 && (
                  <div className="text-gray-500 italic">Console output will appear here...</div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* API Test Details Modal */}
      {selectedTest && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl w-11/12 h-5/6 max-w-6xl">
            <div className="flex items-center justify-between p-4 border-b">
              <div className="flex items-center space-x-2">
                <span className={`text-xs px-2 py-1 rounded font-medium ${
                  selectedTest.method === 'GET' ? 'bg-blue-100 text-blue-700' :
                  selectedTest.method === 'POST' ? 'bg-green-100 text-green-700' :
                  selectedTest.method === 'PUT' ? 'bg-yellow-100 text-yellow-700' :
                  selectedTest.method === 'PATCH' ? 'bg-orange-100 text-orange-700' :
                  selectedTest.method === 'DELETE' ? 'bg-red-100 text-red-700' :
                  'bg-gray-100 text-gray-700'
                }`}>
                  {selectedTest.method}
                </span>
                <h2 className="text-lg font-semibold">{selectedTest.name}</h2>
              </div>
              <div className="flex items-center space-x-2">
                <Button
                  onClick={() => handleRunSingleTest(selectedTest)}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 text-sm"
                  disabled={singleTestRunning}
                >
                  {singleTestRunning ? (
                    <>
                      <i className="fas fa-spinner fa-spin mr-2"></i>
                      Running...
                    </>
                  ) : (
                    <>
                      <i className="fas fa-play mr-2"></i>
                      Run Test
                    </>
                  )}
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => setSelectedTest(null)}
                  className="text-gray-500 hover:text-gray-700"
                >
                  <i className="fas fa-times"></i>
                </Button>
              </div>
            </div>
            
            <div className="flex h-full">
              {/* Tabs */}
              <div className="w-64 border-r bg-gray-50 p-4">
                <div className="space-y-2">
                  <button 
                    onClick={() => setActiveTab('request')}
                    className={`w-full text-left px-3 py-2 rounded font-medium transition-colors ${
                      activeTab === 'request' ? 'bg-blue-100 text-blue-700 border-l-4 border-blue-500' : 'hover:bg-gray-100'
                    }`}
                  >
                    <i className="fas fa-upload mr-2"></i>
                    Request
                  </button>
                  <button 
                    onClick={() => setActiveTab('response')}
                    className={`w-full text-left px-3 py-2 rounded font-medium transition-colors ${
                      activeTab === 'response' ? 'bg-blue-100 text-blue-700 border-l-4 border-blue-500' : 'hover:bg-gray-100'
                    }`}
                  >
                    <i className="fas fa-download mr-2"></i>
                    Response
                  </button>
                  <button 
                    onClick={() => setActiveTab('headers')}
                    className={`w-full text-left px-3 py-2 rounded font-medium transition-colors ${
                      activeTab === 'headers' ? 'bg-blue-100 text-blue-700 border-l-4 border-blue-500' : 'hover:bg-gray-100'
                    }`}
                  >
                    <i className="fas fa-list mr-2"></i>
                    Headers
                  </button>
                  <button 
                    onClick={() => setActiveTab('scripts')}
                    className={`w-full text-left px-3 py-2 rounded font-medium transition-colors ${
                      activeTab === 'scripts' ? 'bg-blue-100 text-blue-700 border-l-4 border-blue-500' : 'hover:bg-gray-100'
                    }`}
                  >
                    <i className="fas fa-code mr-2"></i>
                    Pre-request
                  </button>
                </div>
              </div>

              {/* Content */}
              <div className="flex-1 p-6 overflow-y-auto">
                {activeTab === 'request' && (
                  <div className="space-y-4">
                    <div>
                      <h3 className="font-medium text-gray-700 mb-2">Request URL</h3>
                      <div className="bg-gray-100 p-3 rounded font-mono text-sm">
                        {selectedTest.method} {selectedTest.endpoint}
                      </div>
                    </div>
                    <div>
                      <h3 className="font-medium text-gray-700 mb-2">Request Body</h3>
                      <div className="bg-gray-900 text-green-400 p-4 rounded font-mono text-sm overflow-x-auto">
                        <pre>{typeof selectedTest.requestBody === 'object' ? JSON.stringify(selectedTest.requestBody, null, 2) : (selectedTest.requestBody || 'No request body')}</pre>
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'response' && (
                  <div className="space-y-4">
                    <div>
                      <h3 className="font-medium text-gray-700 mb-2">Response Body</h3>
                      <div className="bg-gray-900 text-green-400 p-4 rounded font-mono text-sm overflow-x-auto">
                        <pre>{typeof selectedTest.responseBody === 'object' ? JSON.stringify(selectedTest.responseBody, null, 2) : (selectedTest.responseBody || 'No response body available')}</pre>
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'headers' && (
                  <div className="space-y-4">
                    <div>
                      <h3 className="font-medium text-gray-700 mb-2">Request Headers</h3>
                      <div className="bg-gray-100 p-3 rounded font-mono text-sm space-y-2">
                        {selectedTest.requestHeaders ? (
                          Object.entries(selectedTest.requestHeaders).map(([key, value]) => (
                            <div key={key}><span className="font-semibold">{key}:</span> {value as string}</div>
                          ))
                        ) : (
                          <div>No request headers available</div>
                        )}
                      </div>
                    </div>
                    <div>
                      <h3 className="font-medium text-gray-700 mb-2">Response Headers</h3>
                      <div className="bg-gray-100 p-3 rounded font-mono text-sm space-y-2">
                        {selectedTest.responseHeaders ? (
                          Object.entries(selectedTest.responseHeaders).map(([key, value]) => (
                            <div key={key}><span className="font-semibold">{key}:</span> {value as string}</div>
                          ))
                        ) : (
                          <div>No response headers available</div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'scripts' && (
                  <div className="space-y-4">
                    <div>
                      <h3 className="font-medium text-gray-700 mb-2">Pre-request Script</h3>
                      <div className="bg-gray-900 text-green-400 p-4 rounded font-mono text-sm overflow-x-auto">
                        <pre>{selectedTest.preRequestScript || '// No pre-request script available'}</pre>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}