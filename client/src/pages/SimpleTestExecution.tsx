import { useState, useEffect } from "react";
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
  const { toast } = useToast();

  // Mock test data - in real app this would come from the project configuration
  const testList = [
    { id: 1, name: "User Authentication Test", method: "POST", endpoint: "/api/auth/login", status: "active" },
    { id: 2, name: "Get User Profile", method: "GET", endpoint: "/api/users/profile", status: "active" },
    { id: 3, name: "Update User Profile", method: "PUT", endpoint: "/api/users/profile", status: "active" },
    { id: 4, name: "Create New Project", method: "POST", endpoint: "/api/projects", status: "active" },
    { id: 5, name: "Get All Projects", method: "GET", endpoint: "/api/projects", status: "active" },
    { id: 6, name: "Update Project Status", method: "PATCH", endpoint: "/api/projects/{id}", status: "active" },
    { id: 7, name: "Delete Project", method: "DELETE", endpoint: "/api/projects/{id}", status: "active" },
    { id: 8, name: "Assign User to Project", method: "POST", endpoint: "/api/projects/{id}/assign", status: "active" },
    { id: 9, name: "Execute Test Suite", method: "POST", endpoint: "/api/projects/{id}/execute", status: "active" },
    { id: 10, name: "Get Test Results", method: "GET", endpoint: "/api/executions/{id}", status: "active" },
    { id: 11, name: "Download Test Report", method: "GET", endpoint: "/api/executions/{id}/report", status: "active" },
    { id: 12, name: "Get Admin Statistics", method: "GET", endpoint: "/api/admin/stats", status: "active" },
  ];

  // Add more tests to reach 132
  const generateTests = () => {
    const baseTests = [...testList];
    const endpoints = [
      { name: "Balance Check", method: "GET", endpoint: "/api/telecash/balance" },
      { name: "Transfer Funds", method: "POST", endpoint: "/api/telecash/transfer" },
      { name: "Transaction History", method: "GET", endpoint: "/api/telecash/transactions" },
      { name: "Account Verification", method: "POST", endpoint: "/api/telecash/verify" },
      { name: "PIN Validation", method: "POST", endpoint: "/api/telecash/validate-pin" },
      { name: "Mobile Money Transfer", method: "POST", endpoint: "/api/telecash/mobile-transfer" },
      { name: "Bill Payment", method: "POST", endpoint: "/api/telecash/bill-payment" },
      { name: "Airtime Purchase", method: "POST", endpoint: "/api/telecash/airtime" },
      { name: "Merchant Payment", method: "POST", endpoint: "/api/telecash/merchant-pay" },
      { name: "Cashout Request", method: "POST", endpoint: "/api/telecash/cashout" },
    ];

    for (let i = 0; i < 120; i++) {
      const endpoint = endpoints[i % endpoints.length];
      baseTests.push({
        id: 13 + i,
        name: `${endpoint.name} ${Math.floor(i / endpoints.length) + 1}`,
        method: endpoint.method,
        endpoint: endpoint.endpoint,
        status: "active"
      });
    }
    return baseTests;
  };

  const allTests = generateTests();

  // Get project details
  const { data: project, isLoading: projectLoading } = useQuery({
    queryKey: [`/api/user/projects/${projectId}`],
  });

  // Get latest execution for this project
  const { data: latestExecution } = useQuery({
    queryKey: [`/api/user/projects/${projectId}/latest-execution`],
    refetchInterval: isExecuting ? 2000 : false,
  });

  // Execute test mutation
  const executeMutation = useMutation({
    mutationFn: async () => {
      return apiRequest(`/api/user/projects/${projectId}/execute`, 'POST', {
        iterations,
        delayRequest: timeDelay,
        selectedTests: null
      });
    },
    onSuccess: () => {
      setShowCachedResults(true); // Enable after successful start
      toast({
        title: "Test Execution Started",
        description: "Your tests are now running...",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Execution Failed",
        description: error.message || "Failed to start test execution",
        variant: "destructive",
      });
    },
  });

  // Check if execution is complete and has HTML report (only when user initiated test)
  useEffect(() => {
    if (showCachedResults && latestExecution && (latestExecution as any).status === 'completed' && (latestExecution as any).htmlReport) {
      // Add a small delay to show loading animation
      setTimeout(() => {
        setIsExecuting(false);
        setHtmlReport((latestExecution as any).htmlReport);
      }, 1000); // Minimum 1 second loading
    }
  }, [latestExecution, isExecuting, showCachedResults]);

  // Add tab functionality after HTML report loads
  useEffect(() => {
    if (htmlReport && showCachedResults) {
      const timer = setTimeout(() => {
        const reportContainer = document.querySelector('[data-testid="newman-report"]');
        if (reportContainer) {
          console.log('Adding tab functionality to Newman report...');
          
          const tabLinks = reportContainer.querySelectorAll('.nav-pills a:not([data-tab-initialized])');
          tabLinks.forEach((link: any) => {
            link.setAttribute('data-tab-initialized', 'true');
            link.addEventListener('click', (e: any) => {
              e.preventDefault();
              console.log('Tab clicked:', link.getAttribute('href'));
              
              // Remove active classes from all tabs and content
              reportContainer.querySelectorAll('.nav-pills .nav-link').forEach((el: any) => {
                el.classList.remove('active');
              });
              reportContainer.querySelectorAll('.tab-pane').forEach((el: any) => {
                el.classList.remove('show', 'active');
              });
              
              // Add active to clicked tab
              link.classList.add('active');
              
              // Show corresponding content
              const targetId = link.getAttribute('href');
              const targetPane = reportContainer.querySelector(targetId);
              if (targetPane) {
                targetPane.classList.add('show', 'active');
                console.log('Successfully switched to tab:', targetId);
              }
            });
          });
          console.log('Tab event listeners added to', tabLinks.length, 'tabs');
        }
      }, 1000);
      
      return () => clearTimeout(timer);
    }
  }, [htmlReport, showCachedResults]);

  const handleEnterProject = () => {
    setShowRunConfiguration(true);
  };

  const handleRunTests = () => {
    setHtmlReport("");
    setIsExecuting(true);
    setShowCachedResults(false);
    setShowRunConfiguration(false);
    executeMutation.mutate();
  };

  if (projectLoading) {
    return <LoadingStates stage="loading" currentStep="Loading project details..." />;
  }

  return (
    <div className="flex gap-6">
      {/* Main Content */}
      <div className={`${showTestList ? 'w-2/3' : 'w-full'} space-y-6 transition-all duration-300`}>
      {/* Step 1: Project Selection */}
      {!showRunConfiguration && !isExecuting && !htmlReport && (
        <Card className="text-center py-12">
          <CardHeader>
            <CardTitle className="text-3xl mb-4">📋 {project ? (project as any).name : 'Loading...'}</CardTitle>
            <p className="text-lg text-gray-600 mb-6">{project ? (project as any).description : 'Loading project details...'}</p>
            <div className="flex justify-center items-center space-x-4 mb-8">
              <Badge variant="outline" className="flex items-center space-x-2 px-4 py-2">
                <i className="fas fa-tools"></i>
                <span>{project ? (project as any).testingTool : 'Loading...'}</span>
              </Badge>
              <Badge 
                variant="outline" 
                className="flex items-center space-x-2 px-4 py-2 cursor-pointer hover:bg-blue-50 hover:border-blue-300 transition-colors"
                onClick={() => setShowTestList(!showTestList)}
                data-testid="badge-tests-available"
              >
                <i className="fas fa-database"></i>
                <span>132 Tests Available</span>
                <i className={`fas ${showTestList ? 'fa-chevron-up' : 'fa-chevron-down'} ml-1`}></i>
              </Badge>
            </div>
            <Button 
              onClick={handleEnterProject}
              size="lg"
              className="bg-gradient-to-r from-green-500 to-blue-600 hover:from-green-600 hover:to-blue-700 text-white px-12 py-4 text-xl"
              data-testid="button-enter-project"
            >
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
            <div className="grid grid-cols-2 gap-6 max-w-md mx-auto mb-8">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Iterations</label>
                <select 
                  value={iterations} 
                  onChange={(e) => setIterations(Number(e.target.value))}
                  className="w-full p-3 border border-gray-300 rounded-lg"
                >
                  <option value={1}>1</option>
                  <option value={2}>2</option>
                  <option value={3}>3</option>
                  <option value={5}>5</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Delay (ms)</label>
                <select 
                  value={timeDelay} 
                  onChange={(e) => setTimeDelay(Number(e.target.value))}
                  className="w-full p-3 border border-gray-300 rounded-lg"
                >
                  <option value={0}>0ms</option>
                  <option value={500}>500ms</option>
                  <option value={1000}>1000ms</option>
                  <option value={2000}>2000ms</option>
                </select>
              </div>
            </div>
            <div className="flex justify-center space-x-4">
              <Button 
                onClick={() => setShowRunConfiguration(false)}
                variant="outline"
                size="lg"
                className="px-8 py-3"
              >
                <i className="fas fa-arrow-left mr-2"></i>
                Back
              </Button>
              <Button 
                onClick={handleRunTests}
                size="lg"
                className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white px-12 py-3"
                data-testid="button-run-tests"
              >
                <i className="fas fa-play mr-3"></i>
                Run Tests
              </Button>
            </div>
          </CardHeader>
        </Card>
      )}

      {/* Step 3: Loading Animation */}
      {(isExecuting || executeMutation.isPending) && !htmlReport && (
        <LoadingStates
          stage="running"
          currentStep={`Executing ${iterations} iteration(s) with ${timeDelay}ms delay...`}
        />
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
                  data-testid="button-download-report"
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
                <div className="flex items-center space-x-2 text-xs text-gray-500">
                  <i className="fas fa-calendar"></i>
                  <span>Last executed: {latestExecution ? new Date((latestExecution as any).completedAt).toLocaleString() : 'Unknown'}</span>
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div 
              className="w-full overflow-auto"
              style={{ height: '80vh', maxHeight: '800px' }}
              dangerouslySetInnerHTML={{ __html: htmlReport }}
              data-testid="newman-report"
            />
          </CardContent>
        </Card>
      )}
      </div>

      {/* Test List Panel */}
      {showTestList && (
        <div className="w-1/3 bg-white border-l border-gray-200 h-screen sticky top-0">
          <div className="p-4 border-b border-gray-200 bg-gray-50">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-900">Test Collection</h3>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowTestList(false)}
                data-testid="button-close-test-list"
              >
                <i className="fas fa-times"></i>
              </Button>
            </div>
            <p className="text-sm text-gray-600 mt-1">132 tests available</p>
          </div>
          
          <div className="h-full overflow-y-auto pb-20">
            <div className="p-4 space-y-3">
              {allTests.map((test, index) => (
                <div
                  key={test.id}
                  className="border border-gray-200 rounded-lg p-3 hover:bg-gray-50 transition-colors"
                  data-testid={`test-item-${test.id}`}
                >
                  <div className="flex items-start justify-between">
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
                    <div className="flex items-center space-x-1 ml-2">
                      <span className="w-2 h-2 bg-green-500 rounded-full" title="Active"></span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}