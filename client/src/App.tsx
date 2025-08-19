import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/useAuth";
import Landing from "@/pages/Landing";
import AdminDashboard from "@/pages/AdminDashboard";
import UserDashboard from "@/pages/UserDashboard";
import Dashboard from "@/pages/Dashboard";
import SimpleTestExecution from "@/pages/SimpleTestExecution";
import TestHistory from "@/pages/TestHistory";
import TestToolsIntegration from "@/pages/TestToolsIntegration";
import AllHistory from "@/pages/AllHistory";
import History from "@/pages/History";
import ReportViewer from "@/pages/ReportViewer";
import NotFound from "@/pages/not-found";

function Router() {
  const { user, isLoading, isAuthenticated } = useAuth();

  if (isLoading) {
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

  return (
    <Switch>
      {!isAuthenticated ? (
        <Route path="/" component={Landing} />
      ) : (
        <>
          <Route path="/" component={user?.role === 'admin' ? AdminDashboard : UserDashboard} />
          <Route path="/admin" component={AdminDashboard} />
          <Route path="/user" component={UserDashboard} />
          <Route path="/dashboard" component={Dashboard} />
          <Route path="/test/:projectId" component={SimpleTestExecution} />
          <Route path="/history/:projectId" component={TestHistory} />
          <Route path="/history" component={History} />
          <Route path="/report/:executionId" component={({ executionId }: { executionId: string }) => <ReportViewer executionId={executionId} />} />
          <Route path="/tools" component={TestToolsIntegration} />
        </>
      )}
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
