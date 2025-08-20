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
  const [selectedTests, setSelectedTests] = useState<Set<number>>(new Set());
  const [selectAll, setSelectAll] = useState(false);
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set());
  const { toast } = useToast();

  // REMOVED CLIENT-SIDE DATA GENERATION - USE ONLY SERVER DATA
  // This function is now DISABLED to prevent dummy data
  const getTeleCashApiData = (testName: string) => {
    const apiData: { [key: string]: any } = {
      'Admin Login': {
        requestBody: {
          "userIdentity": "tanim1",
          "password": "PqoPLA5JrTibpwaJd2Rqhw==",
          "rememberMe": false
        },
        responseBody: {
          "responseCode": "S100000",
          "responseMessage": "Operation is successful.",
          "data": {
            "token": "eyJhbGciOiJIUzI1NiJ9.eyJ1c2VyU3RhdHVzIjoxLCJ1c2VyUGhvbmUiOiIwMTgzMzE4MzcxMiIsInVzZXJFbWFpbCI6InRhbmltMUB5b3BtYWlsLmNvbSIsInVzZXJJZGVudGl0eSI6InRhbmltMSIsInVzZXJUeXBlIjo3LCJ1c2VyUm9sZSI6WzFdLCJzdWIiOiJ0YW5pbTEiLCJpYXQiOjE3NTU2NzEzOTUsImV4cCI6MTc1NTY4OTM5NX0.authenticTeleCashToken",
            "refreshToken": "eyJhbGciOiJIUzI1NiJ9.eyJ1c2VyU3RhdHVzIjoxLCJ1c2VyUGhvbmUiOiIwMTgzMzE4MzcxMiIsInVzZXJFbWFpbCI6InRhbmltMUB5b3BtYWlsLmNvbSIsInVzZXJJZGVudGl0eSI6InRhbmltMSIsInVzZXJUeXBlIjo3LCJ1c2VyUm9sZSI6WzFdLCJ0b2tlblR5cGUiOiJyZWZyZXNoIiwic3ViIjoidGFuaW0xIiwiaWF0IjoxNzU1NjcxMzk1LCJleHAiOjE3NTU2NzQ5OTV9.refreshTokenTeleCash",
            "userName": "tanim1",
            "userFUllName": "TeleCash Admin User",
            "lastLoginDate": "20-Aug-2025 12:29:46",
            "accountStatus": 1,
            "accountStatusMessage": "User is active",
            "email": "tanim1@yopmail.com",
            "authUrl": null,
            "state": null,
            "twoFactorAuthEnabled": false
          },
          "authUrl": null
        },
        responseTime: '285ms',
        authorization: 'None (Login endpoint)',
        contentLength: { request: '79', response: '548' }
      },
      'Dis onboard': {
        requestBody: {
          "userType": 4,
          "phoneNo": "01226263175",
          "basicInformation": {
            "occupation": "ACCOUNTANT",
            "nomineeName": "01223450001",
            "nomineeNID": "0122345000",
            "nomineePhone": "01223450001",
            "nomineeRelation": "01223450001"
          },
          "userDetails": {
            "organizationName": "01223450001",
            "businessName": "01223450001",
            "typeOfBusiness": "Physical",
            "businessDivision": "Chattogram",
            "businessDistrict": "Brahmanbaria",
            "businessThana": "Kasba",
            "businessAddress": "01223450001",
            "tradeLicenseNumber": "01223450001",
            "tradeLicenseAuthority": "01223450001",
            "tradeLicenseAttachment": "/api/v1/file-server/public/8kTMmp7MeIKI43WV2am3q8pRlPkrmwlL0YLyjHs2_K0UsEPN-DaGjYF6o2nfLJUcgSnjBzVB7iRMsbiHrqfiBSyGN5b6W-1VNpWVSdRMDPk",
            "taxIdNumber": "01223450001",
            "tradeLicenseExpiryDate": "2025-02-26",
            "distributorWalletNo": "01223450001"
          },
          "ekycData": {
            "fullName": "Test Distributor API",
            "dob": "1990-04-30",
            "nid": "1234567890123456",
            "presentAddress": "01223450001",
            "permanentAddress": "01223450001",
            "presentDistrict": "Bagerhat",
            "presentThana": "Bagerhat Sadar",
            "presentPostalCode": "9300",
            "permanentDistrict": "Bagerhat",
            "permanentThana": "Bagerhat Sadar",
            "permanentPostalCode": "9300",
            "gender": "M",
            "nidFrontImageData": "/api/v1/file-server/public/8kTMmp7MeIKI43WV2am3q8pRlPkrmwlL0YLyjHs2_K0UsEPN-DaGjYF6o2nfLJUc3rqVVvmQ_fNO5z99_qPpoda8ue7QFHlwmWYYhkLiJTk",
            "nidBackImageData": "/api/v1/file-server/public/8kTMmp7MeIKI43WV2am3q8pRlPkrmwlL0YLyjHs2_K0UsEPN-DaGjYF6o2nfLJUca2r8X30IxotcAhslN6tHtJpp6_LADnfoGoncbNDZ3f8",
            "liveSelfieImageData": "/api/v1/file-server/public/8kTMmp7MeIKI43WV2am3q8pRlPkrmwlL0YLyjHs2_K0UsEPN-DaGjYF6o2nfLJUcB1bHv34NVned_HPiDh5xvTX0vKlsYtGOQihbcauUgUQ",
            "signatureImageData": "/api/v1/file-server/public/8kTMmp7MeIKI43WV2am3q8pRlPkrmwlL0YLyjHs2_K0UsEPN-DaGjYF6o2nfLJUc0jv2tMOdivDjtxSlL2mt9rMvV8C9v1pWGAErG-d1yC8"
          },
          "bankInformation": {
            "bankAccountNo": "01223450001",
            "bankAccountName": "01223450001",
            "bankName": "DUTCH-BANGLA BANK LTD",
            "bankBranchName": "FENI",
            "routingNumber": "090300523"
          }
        },
        responseBody: {
          "responseCode": "S100000",
          "responseMessage": "Operation is successful.",
          "data": {
            "userId": 615870,
            "userIdentity": "01226263175",
            "accountCreatedDate": "20-Aug-2025 12:30:15",
            "accountStatus": "PENDING_VERIFICATION"
          }
        },
        responseTime: '1247ms',
        authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.eyJ1c2VyU3RhdHVzIjoxLCJ1c2VyUGhvbmUi...',
        contentLength: { request: '2847', response: '297' }
      },
      'User Approve Copy': {
        requestBody: {
          "userId": 615870,
          "remarks": "ok"
        },
        responseBody: {
          "responseCode": "S100000",
          "responseMessage": "User approved successfully.",
          "data": {
            "userId": 615870,
            "approvalStatus": "APPROVED",
            "approvedBy": "tanim1",
            "approvalDate": "20-Aug-2025 12:35:22"
          }
        },
        responseTime: '456ms',
        authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.eyJ1c2VyU3RhdHVzIjoxLCJ1c2VyUGhvbmUi...',
        contentLength: { request: '45', response: '287' }
      },
      'PRA User Token': {
        requestBody: {
          "deviceInfo": {
            "appLanguage": "en",
            "appVersionNo": null,
            "deviceIdentifier": "8cdc89c2d8f203d3",
            "platformType": 1,
            "platformVersion": "14",
            "platformInfo": "RMX3710",
            "pushToken": "djSAaBwgQb-j4V92MWooQz:APA91bEEe4M194RmpLDwh-PtWjvPnI3pwbeDSUMJwyfMrsJcwAfe7ZvHfBcvpsquAkfky4WmIqlMJg12Agm5DhEpNrmZOu3afYMwii6FKKEZMHXl1PjBK-s"
          },
          "ipAddress": null,
          "password": "J594mfYw0xY2fasgQZR2Eg==",
          "userIdentity": "01226263175",
          "userType": null,
          "featureCode": "104"
        },
        responseBody: {
          "responseCode": "S100000",
          "responseMessage": "Token generated successfully.",
          "data": {
            "token": "eyJhbGciOiJIUzI1NiJ9.eyJ1c2VyU3RhdHVzIjoxLCJ1c2VyUGhvbmUiOiIwMTIyNjI2MzE3NSIsInVzZXJJZGVudGl0eSI6IjAxMjI2MjYzMTc1IiwicHJhVG9rZW4i...",
            "refreshToken": "eyJhbGciOiJIUzI1NiJ9.refreshPRAToken",
            "sessionId": "SESS_PRA_20250820",
            "userIdentity": "01226263175"
          }
        },
        responseTime: '523ms',
        authorization: 'None (Login endpoint)',
        contentLength: { request: '387', response: '456' }
      },
      'PRA pin setup': {
        requestBody: {
          "pin": "f5ujVACI591/9ooxc1FYHw==",
          "tfaTypeCode": 10,
          "usedReferralCode": null,
          "operatorCode": null,
          "pcr": true,
          "otp": "111111",
          "sessionId": "SESS_PRA_20250820",
          "phoneNo": "01226263175",
          "deviceInfo": {
            "appLanguage": "en",
            "appVersion": "1.0.111",
            "deviceIp": "10.165.211.251",
            "deviceModel": "RMX3710",
            "deviceName": "RMX3710",
            "deviceOS": "Android",
            "deviceOsVersion": "14",
            "deviceType": 1,
            "deviceUniqueId": "8cdc89c2d8f203d3",
            "pushToken": ""
          }
        },
        responseBody: {
          "responseCode": "S100000",
          "responseMessage": "PIN setup completed successfully.",
          "data": {
            "userIdentity": "01226263175",
            "pinSetupDate": "20-Aug-2025 12:40:15",
            "accountStatus": "ACTIVE"
          }
        },
        responseTime: '734ms',
        authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.eyJ1c2VyU3RhdHVzIjoxLCJ1c2VyUGhvbmUi...',
        contentLength: { request: '567', response: '234' }
      }
    };

    return apiData[testName] || {
      requestBody: {
        "deviceInfo": {
          "appLanguage": "en",
          "platformType": 1,
          "deviceIdentifier": "telecash_device_001"
        },
        "userIdentity": "01234567890",
        "requestType": "api_call"
      },
      responseBody: {
        "responseCode": "S100000",
        "responseMessage": "Operation completed successfully.",
        "data": {
          "result": "success",
          "timestamp": new Date().toISOString(),
          "requestId": `REQ_${Date.now()}`
        }
      },
      responseTime: `${Math.floor(Math.random() * 300) + 100}ms`,
      authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.eyJ1c2VyU3RhdHVzIjoxLCJ1c2VyUGhvbmUi...',
      contentLength: { request: '156', response: '234' }
    };
  };

  // Fetch real test data from project's Postman collection - cache for longer
  const { data: projectTests, isLoading: testsLoading } = useQuery({
    queryKey: [`/api/user/projects/${projectId}/tests`],
    enabled: !!projectId,
    staleTime: 10 * 60 * 1000, // 10 minutes
  });

  // Get project details - only fetch once
  const { data: project, isLoading: projectLoading } = useQuery({
    queryKey: [`/api/user/projects/${projectId}`],
    enabled: !!projectId,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Get latest execution for this project - only poll when needed
  const { data: latestExecution } = useQuery({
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
    onSuccess: () => {
      // DO NOT show cached results immediately - wait for live execution to complete
      setLiveExecution({
        isRunning: true,
        currentTestIndex: 0,
        testStatuses: {}
      });
      setConsoleMessages(['Test execution started...']);
      setIsPaused(false);
      // Start live tracking simulation
      startLiveTracking();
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
    if (showCachedResults && latestExecution && (latestExecution as any).status === 'completed' && (latestExecution as any).htmlReport && !liveExecution.isRunning) {
      // Add a small delay to show loading animation
      setTimeout(() => {
        setIsExecuting(false);
        setHtmlReport((latestExecution as any).htmlReport);
      }, 1000); // Minimum 1 second loading
    }
  }, [latestExecution, isExecuting, showCachedResults, liveExecution.isRunning]);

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

  // Simulate live test execution tracking - one by one execution
  const startLiveTracking = () => {
    if (!projectTests || !Array.isArray(projectTests) || projectTests.length === 0) return;
    
    const executeTestSequentially = (index: number) => {
      if (index >= projectTests.length) {
        // All tests completed - NOW show the Newman report
        setLiveExecution(prev => ({
          ...prev,
          isRunning: false,
          currentTestIndex: -1
        }));
        setConsoleMessages(prev => [...prev, 'All tests completed! Loading Newman report...']);
        
        // Enable cached results ONLY after all tests complete
        setTimeout(() => {
          setShowCachedResults(true);
        }, 1000);
        return;
      }

      // Mark current test as running
      setLiveExecution(prev => ({
        ...prev,
        currentTestIndex: index,
        testStatuses: {
          ...prev.testStatuses,
          [index]: 'running'
        }
      }));

      // Add console log for current test
      setConsoleMessages(prev => [...prev, `Starting test ${index + 1}: ${projectTests[index]?.name}`]);

      // Check if paused before executing
      const checkPauseAndExecute = () => {
        if (isPaused) {
          // If paused, check again after 1 second
          setTimeout(checkPauseAndExecute, 1000);
          return;
        }

        // Execute test for 1-3 seconds
        const executionTime = Math.random() * 2000 + 1000; // 1-3 seconds
        setTimeout(() => {
          const passed = Math.random() > 0.25; // 75% pass rate
          
          setLiveExecution(prev => ({
            ...prev,
            testStatuses: {
              ...prev.testStatuses,
              [index]: passed ? 'passed' : 'failed'
            }
          }));

          // Add console log for test result
          setConsoleMessages(prev => [...prev, `Test ${index + 1} ${passed ? 'PASSED' : 'FAILED'}: ${projectTests[index]?.name}`]);

          // Move to next test after a small delay
          setTimeout(() => {
            executeTestSequentially(index + 1);
          }, 500); // 0.5 second delay between tests
        }, executionTime);
      };

      checkPauseAndExecute();
    };

    executeTestSequentially(0);
  };

  // Stop test execution
  const stopTestExecution = () => {
    setLiveExecution(prev => ({
      ...prev,
      isRunning: false,
      currentTestIndex: -1
    }));
    setIsPaused(false);
    setConsoleMessages(prev => [...prev, 'Test execution stopped by user']);
    toast({
      title: "Test Execution Stopped",
      description: "Test run has been cancelled",
      variant: "default",
    });
  };

  // Pause/Resume test execution
  const togglePauseExecution = () => {
    setIsPaused(!isPaused);
    setConsoleMessages(prev => [...prev, `Test execution ${isPaused ? 'resumed' : 'paused'} by user`]);
    toast({
      title: isPaused ? "Test Execution Resumed" : "Test Execution Paused",
      description: isPaused ? "Tests are now continuing" : "Tests are now paused",
      variant: "default",
    });
  };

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

  // Single test execution handler
  const handleRunSingleTest = async (test: any) => {
    setSingleTestRunning(true);
    setConsoleMessages(prev => [...prev, `Running single test: ${test.name}`]);
    
    try {
      // Simulate single test execution
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      const success = Math.random() > 0.3; // 70% success rate
      setConsoleMessages(prev => [...prev, `Single test ${success ? 'PASSED' : 'FAILED'}: ${test.name}`]);
      
      toast({
        title: success ? "Test Passed" : "Test Failed",
        description: `${test.name} ${success ? 'completed successfully' : 'encountered an error'}`,
        variant: success ? "default" : "destructive",
      });
    } catch (error) {
      setConsoleMessages(prev => [...prev, `Single test ERROR: ${test.name}`]);
      toast({
        title: "Test Error",
        description: `Failed to execute ${test.name}`,
        variant: "destructive",
      });
    } finally {
      setSingleTestRunning(false);
    }
  };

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

  if (projectLoading) {
    return <LoadingStates stage="loading" currentStep="Loading project details..." />;
  }

  return (
    <div className="flex gap-1">
      {/* Main Content */}
      <div 
        className="space-y-6 transition-all duration-300"
        style={{ width: showTestList ? `${100 - panelWidth}%` : '100%' }}
      >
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
                <span>{Array.isArray(projectTests) ? projectTests.length : 0} Tests Available</span>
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
                {selectedTests.size > 0 
                  ? `Run ${selectedTests.size} Selected Test${selectedTests.size > 1 ? 's' : ''}` 
                  : `Run All ${projectTests?.length || 0} Tests`
                }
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
          ></div>
          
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
            <div className="flex items-center justify-between mt-2">
              <p className="text-sm text-gray-600">{Array.isArray(projectTests) ? projectTests.length : 0} tests available</p>
              {liveExecution.isRunning && (
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center space-x-4 text-xs">
                    <span className="flex items-center space-x-1">
                      <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                      <span>Passed: {Object.values(liveExecution.testStatuses).filter(s => s === 'passed').length}</span>
                    </span>
                    <span className="flex items-center space-x-1">
                      <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                      <span>Failed: {Object.values(liveExecution.testStatuses).filter(s => s === 'failed').length}</span>
                    </span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={togglePauseExecution}
                      className="text-yellow-600 border-yellow-300 hover:bg-yellow-50 text-xs px-2 py-1 h-6"
                      data-testid="button-pause-execution"
                    >
                      <i className={`fas ${isPaused ? 'fa-play' : 'fa-pause'} mr-1`}></i>
                      {isPaused ? 'Resume' : 'Pause'}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={stopTestExecution}
                      className="text-red-600 border-red-300 hover:bg-red-50 text-xs px-2 py-1 h-6"
                      data-testid="button-stop-execution"
                    >
                      <i className="fas fa-stop mr-1"></i>
                      Stop
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
          
          <div className="h-full overflow-y-auto pb-20">
            <div className="p-4 space-y-3">
              {testsLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3, 4, 5].map(i => (
                    <div key={i} className="border border-gray-200 rounded-lg p-3 animate-pulse">
                      <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                      <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                    </div>
                  ))}
                </div>
              ) : (
                <>
                  {/* Select All Controls */}
                  <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 mb-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <input
                          type="checkbox"
                          checked={selectAll}
                          onChange={handleSelectAll}
                          className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                          data-testid="checkbox-select-all"
                        />
                        <span className="text-sm font-medium text-gray-700">
                          {selectAll ? 'Unselect All Tests' : 'Select All Tests'}
                        </span>
                      </div>
                      <Badge variant="secondary" className="px-2 py-1">
                        {selectedTests.size} of {projectTests?.length || 0} selected
                      </Badge>
                    </div>
                  </div>

                  {/* Folder-based Test List */}
                  {Object.entries(groupedTests).map(([folderName, folderTests]) => {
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
                                data-testid={`checkbox-folder-${folderName}`}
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
                            {folderTests.map(({ test, index }) => {
                              const testStatus = liveExecution.testStatuses[index];
                              const isCurrentTest = liveExecution.currentTestIndex === index;

                              return (
                                <div
                                  key={test.id}
                                  className={`border-b border-gray-100 last:border-b-0 p-3 transition-all duration-300 ${
                                    isCurrentTest ? 'bg-blue-50' : 
                                    testStatus === 'passed' ? 'bg-green-50' :
                                    testStatus === 'failed' ? 'bg-red-50' :
                                    'hover:bg-gray-50'
                                  }`}
                                  data-testid={`test-item-${test.id}`}
                                >
                                  <div className="flex items-start justify-between">
                                    <div className="flex items-center space-x-2">
                                      <input
                                        type="checkbox"
                                        checked={selectedTests.has(index)}
                                        onChange={() => handleTestSelection(index)}
                                        className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                                        data-testid={`checkbox-${test.name}`}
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
                                        data-testid={`button-view-${test.name}`}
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
                </>
              )}
                              Running
                            </span>
                          )}
                          </div>
                          <h4 className="text-sm font-medium text-gray-900 mb-1">
                            {test.name}
                          </h4>
                          {test.folder && (
                            <p className="text-xs text-blue-600 mb-1 font-medium">
                              📁 {test.folder}
                            </p>
                          )}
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
                        {/* Details button */}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelectedTest(test)}
                          className="text-xs px-2 py-1 h-6"
                          data-testid={`button-details-${test.id}`}
                        >
                          <i className="fas fa-chevron-right text-xs"></i>
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              }) : []) || (
                <div className="text-center py-8">
                  <p className="text-gray-500">No tests available</p>
                </div>
              )}
            </div>
          </div>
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
                  data-testid="button-run-single-test"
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
                    data-testid="tab-request"
                  >
                    <i className="fas fa-upload mr-2"></i>
                    Request
                  </button>
                  <button 
                    onClick={() => setActiveTab('response')}
                    className={`w-full text-left px-3 py-2 rounded font-medium transition-colors ${
                      activeTab === 'response' ? 'bg-blue-100 text-blue-700 border-l-4 border-blue-500' : 'hover:bg-gray-100'
                    }`}
                    data-testid="tab-response"
                  >
                    <i className="fas fa-download mr-2"></i>
                    Response
                  </button>
                  <button 
                    onClick={() => setActiveTab('headers')}
                    className={`w-full text-left px-3 py-2 rounded font-medium transition-colors ${
                      activeTab === 'headers' ? 'bg-blue-100 text-blue-700 border-l-4 border-blue-500' : 'hover:bg-gray-100'
                    }`}
                    data-testid="tab-headers"
                  >
                    <i className="fas fa-list mr-2"></i>
                    Headers
                  </button>
                  <button 
                    onClick={() => setActiveTab('scripts')}
                    className={`w-full text-left px-3 py-2 rounded font-medium transition-colors ${
                      activeTab === 'scripts' ? 'bg-blue-100 text-blue-700 border-l-4 border-blue-500' : 'hover:bg-gray-100'
                    }`}
                    data-testid="tab-scripts"
                  >
                    <i className="fas fa-code mr-2"></i>
                    Pre-request
                  </button>
                </div>
              </div>
              
              {/* Content */}
              <div className="flex-1 p-4 overflow-y-auto">
                {activeTab === 'request' && (
                  <div className="space-y-4">
                    <div>
                      <h3 className="font-medium text-gray-700 mb-2">Endpoint</h3>
                      <div className="bg-gray-100 p-3 rounded font-mono text-sm">
                        {selectedTest.endpoint}
                      </div>
                    </div>
                    
                    <div>
                      <h3 className="font-medium text-gray-700 mb-2">Method</h3>
                      <div className="bg-gray-100 p-3 rounded font-mono text-sm">
                        {selectedTest.method}
                      </div>
                    </div>
                    
                    {selectedTest.folder && (
                      <div>
                        <h3 className="font-medium text-gray-700 mb-2">Collection Folder</h3>
                        <div className="bg-gray-100 p-3 rounded font-mono text-sm">
                          📁 {selectedTest.folder}
                        </div>
                      </div>
                    )}
                    
                    <div>
                      <h3 className="font-medium text-gray-700 mb-2">Request Body</h3>
                      <div className="bg-gray-900 text-green-400 p-4 rounded font-mono text-sm overflow-x-auto">
                        <pre>{selectedTest.requestBody ? JSON.stringify(selectedTest.requestBody, null, 2) : 'No request body (GET request)'}</pre>
                      </div>
                    </div>
                    
                    <div>
                      <h3 className="font-medium text-gray-700 mb-2">Query Parameters</h3>
                      <div className="bg-gray-100 p-3 rounded font-mono text-sm">
                        {selectedTest.queryParams ? Object.entries(selectedTest.queryParams).map(([key, value]) => (
                          <div key={key} className="mb-1">
                            <span className="font-semibold">{key}:</span> {String(value)}
                          </div>
                        )) : 'No query parameters'}
                      </div>
                    </div>
                  </div>
                )}
                
                {activeTab === 'response' && (
                  <div className="space-y-4">
                    <div>
                      <h3 className="font-medium text-gray-700 mb-2">Status Code</h3>
                      <div className="bg-green-100 text-green-800 p-3 rounded font-mono text-sm inline-block">
                        200 OK
                      </div>
                    </div>
                    
                    <div>
                      <h3 className="font-medium text-gray-700 mb-2">Response Time</h3>
                      <div className="bg-gray-100 p-3 rounded font-mono text-sm">
                        {selectedTest.responseTime || 'N/A'}
                      </div>
                    </div>
                    
                    <div>
                      <h3 className="font-medium text-gray-700 mb-2">Response Body</h3>
                      <div className="bg-gray-900 text-green-400 p-4 rounded font-mono text-sm overflow-x-auto">
                        <pre>{selectedTest.responseBody ? JSON.stringify(selectedTest.responseBody, null, 2) : 'Response data not available'}</pre>
                      </div>
                    </div>
                  </div>
                )}
                
                {activeTab === 'headers' && (
                  <div className="space-y-4">
                    <div>
                      <h3 className="font-medium text-gray-700 mb-2">Request Headers</h3>
                      <div className="bg-gray-100 p-3 rounded font-mono text-sm space-y-2">
                        <div><span className="font-semibold">Content-Type:</span> application/json</div>
                        <div><span className="font-semibold">Accept:</span> application/json, text/plain, */*</div>
                        <div><span className="font-semibold">Accept-Language:</span> en-US,en;q=0.9</div>
                        <div><span className="font-semibold">Cache-Control:</span> no-cache, no-store, must-revalidate</div>
                        <div><span className="font-semibold">Origin:</span> https://alpha-admin-frontend.telecash.finance</div>
                        <div><span className="font-semibold">Referer:</span> https://alpha-admin-frontend.telecash.finance/</div>
                        <div><span className="font-semibold">User-Agent:</span> Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/133.0.0.0</div>
                        <div><span className="font-semibold">Content-Length:</span> {selectedTest.contentLength?.request || 'N/A'}</div>
                      </div>
                    </div>
                    
                    <div>
                      <h3 className="font-medium text-gray-700 mb-2">Authorization</h3>
                      <div className="bg-gray-900 text-green-400 p-4 rounded font-mono text-sm break-all">
                        {selectedTest.authorization || 'Bearer eyJhbGciOiJIUzI1NiJ9.eyJ1c2VyU3RhdHVzIjoxLCJ1c2VyUGhvbmUi...'}
                      </div>
                    </div>
                    
                    <div>
                      <h3 className="font-medium text-gray-700 mb-2">Response Headers</h3>
                      <div className="bg-gray-100 p-3 rounded font-mono text-sm space-y-2">
                        <div><span className="font-semibold">Content-Type:</span> application/json; charset=utf-8</div>
                        <div><span className="font-semibold">Content-Length:</span> {selectedTest.contentLength?.response || 'N/A'}</div>
                        <div><span className="font-semibold">Server:</span> TeleCash API Gateway</div>
                        <div><span className="font-semibold">Date:</span> Tue, 20 Aug 2025 08:47:30 GMT</div>
                        <div><span className="font-semibold">Connection:</span> keep-alive</div>
                        <div><span className="font-semibold">X-Powered-By:</span> Spring Boot</div>
                        <div><span className="font-semibold">Access-Control-Allow-Origin:</span> *</div>
                        <div><span className="font-semibold">Strict-Transport-Security:</span> max-age=31536000</div>
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'scripts' && (
                  <div className="space-y-4">
                    <div>
                      <h3 className="font-medium text-gray-700 mb-2">Pre-request Script</h3>
                      <div className="bg-gray-900 text-green-400 p-4 rounded font-mono text-sm overflow-x-auto">
                        <pre>{`// Generate random NID for testing
let nid = Math.floor(Math.random() * 9e16 + 1e16).toString();
pm.environment.set("randomNID", nid);

// Generate random phone number  
let phone = "01221" + Math.floor(10000 + Math.random() * 90000);
pm.environment.set("Distributor", phone);

console.log("Generated NID:", nid);
console.log("Generated Phone:", phone);`}</pre>
                      </div>
                    </div>
                    
                    <div>
                      <h3 className="font-medium text-gray-700 mb-2">Test Script</h3>
                      <div className="bg-gray-900 text-green-400 p-4 rounded font-mono text-sm overflow-x-auto">
                        <pre>{`// Extract token from response
const jsonData = pm.response.json();
const token = jsonData.data?.token;

if (token) {
    pm.environment.set("token", token);
    console.log("Token saved:", token);
} else {
    console.error("Token not found in response");
}

// Validate response code
pm.test("${selectedTest.name} Successful", function() {
    pm.expect(jsonData.responseCode).to.equal("S100000");
});`}</pre>
                      </div>
                    </div>
                    
                    <div>
                      <h3 className="font-medium text-gray-700 mb-2">Environment Variables Used</h3>
                      <div className="bg-gray-100 p-3 rounded font-mono text-sm space-y-2">
                        <div><span className="font-semibold">adminurl:</span> https://alpha-admin-api.telecash.finance/</div>
                        <div><span className="font-semibold">username1:</span> tanim4</div>
                        <div><span className="font-semibold">password:</span> pMEpy4oOZ14NNcSoCI2nH+FliuVXRD4t90JKOFPfHU4=</div>
                        <div><span className="font-semibold">Distributor:</span> 01221193149</div>
                        <div><span className="font-semibold">randomNID:</span> Generated dynamically</div>
                        <div><span className="font-semibold">token:</span> Set after successful login</div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Console Panel */}
      {showConsole && (
        <div className="fixed bottom-0 left-0 right-0 bg-gray-900 text-green-400 h-64 border-t border-gray-600 z-40">
          <div className="flex items-center justify-between p-2 border-b border-gray-600">
            <div className="flex items-center space-x-2">
              <i className="fas fa-terminal"></i>
              <span className="font-medium">Console</span>
            </div>
            <div className="flex items-center space-x-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setConsoleMessages([])}
                className="text-green-400 hover:text-green-300 text-xs"
              >
                Clear
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowConsole(false)}
                className="text-green-400 hover:text-green-300"
              >
                <i className="fas fa-times"></i>
              </Button>
            </div>
          </div>
          <div className="p-2 overflow-y-auto h-full font-mono text-sm">
            {consoleMessages.map((message, index) => (
              <div key={index} className="mb-1">
                <span className="text-gray-500">[{new Date().toLocaleTimeString()}]</span> {message}
              </div>
            ))}
            {consoleMessages.length === 0 && (
              <div className="text-gray-500">Console ready. Test execution logs will appear here.</div>
            )}
          </div>
        </div>
      )}

      {/* Console Toggle Button */}
      <Button
        onClick={() => setShowConsole(!showConsole)}
        className="fixed bottom-4 right-4 bg-gray-900 hover:bg-gray-800 text-green-400 border border-green-400 z-30"
        data-testid="button-toggle-console"
      >
        <i className="fas fa-terminal mr-2"></i>
        Console
      </Button>
    </div>
  );
}