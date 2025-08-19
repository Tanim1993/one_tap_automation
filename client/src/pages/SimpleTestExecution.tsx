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
  const { toast } = useToast();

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
      return apiRequest(`/api/user/projects/${projectId}/execute`, 'POST', {});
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

  const handleRunTests = () => {
    setHtmlReport("");
    setIsExecuting(true);
    setShowCachedResults(false); // Reset this first
    executeMutation.mutate();
  };

  if (projectLoading) {
    return <LoadingStates stage="loading" currentStep="Loading project details..." />;
  }

  return (
    <div className="space-y-6">
      {/* Project Header */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center space-x-2">
                <i className="fas fa-flask text-blue-600"></i>
                <span>{project ? (project as any).name : 'Loading...'}</span>
              </CardTitle>
              <p className="text-gray-600 mt-2">{project ? (project as any).description : 'Loading project details...'}</p>
            </div>
            
            <div className="flex items-center space-x-3">
              <Badge variant="outline" className="flex items-center space-x-1">
                <i className="fas fa-tools"></i>
                <span>{project ? (project as any).testingTool : 'Loading...'}</span>
              </Badge>
              
              {/* Run Configuration Display */}
              <div className="flex items-center space-x-2 text-sm text-gray-600">
                <i className="fas fa-cog"></i>
                <span>Config:</span>
                <Badge variant="secondary">Iterations: 1</Badge>
                <Badge variant="secondary">Timeout: 0ms</Badge>
              </div>
              
              <Button 
                onClick={handleRunTests}
                disabled={isExecuting || executeMutation.isPending}
                className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white px-6 py-2"
                data-testid="button-run-tests"
              >
                {isExecuting || executeMutation.isPending ? (
                  <>
                    <i className="fas fa-spinner fa-spin mr-2"></i>
                    Running Tests...
                  </>
                ) : (
                  <>
                    <i className="fas fa-play mr-2"></i>
                    Run Tests
                  </>
                )}
              </Button>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Loading State */}
      {(isExecuting || executeMutation.isPending) && !htmlReport && (
        <LoadingStates
          stage="running"
          currentStep="Executing TeleCash API tests and generating Newman report..."
        />
      )}

      {/* Newman HTML Report */}
      {htmlReport && showCachedResults && (
        <Card>
          <CardHeader className="py-2">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center space-x-2 text-sm">
                <i className="fas fa-chart-bar text-green-600"></i>
                <span>Test Results</span>
              </CardTitle>
              <div className="flex items-center space-x-2 text-xs text-gray-500">
                <i className="fas fa-clock"></i>
                <span>Last executed: {latestExecution ? new Date((latestExecution as any).completedAt).toLocaleString() : 'Unknown'}</span>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div 
              className="w-full overflow-auto"
              style={{ height: '75vh', maxHeight: '750px' }}
              dangerouslySetInnerHTML={{ __html: htmlReport }}
              data-testid="newman-report"
            />
          </CardContent>
        </Card>
      )}

      {/* No Report State - Always show when no tests have been run */}
      {!showCachedResults && !isExecuting && (
        <Card>
          <CardContent className="text-center py-12">
            <i className="fas fa-play-circle text-6xl text-gray-300 mb-4"></i>
            <h3 className="text-xl font-semibold text-gray-700 mb-2">
              No Previous Results
            </h3>
            <p className="text-gray-500 mb-6">
              Click "Run Tests" to execute your test collection and view the detailed Newman report.
            </p>
            <Button 
              onClick={handleRunTests}
              disabled={isExecuting || executeMutation.isPending}
              className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white px-8 py-3"
              data-testid="button-run-tests-empty"
            >
              <i className="fas fa-rocket mr-2"></i>
              Start Test Execution
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}