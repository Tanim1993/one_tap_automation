import React from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface ViewModeSelectorProps {
  viewMode: 'developer' | 'business';
  onViewModeChange: (mode: 'developer' | 'business') => void;
}

export function ViewModeSelector({ viewMode, onViewModeChange }: ViewModeSelectorProps) {
  return (
    <Card className="border-2 border-blue-100 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950 dark:to-indigo-950">
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <i className="fas fa-eye text-blue-600 text-lg"></i>
            <div>
              <h3 className="font-semibold text-gray-900 dark:text-white">View Mode</h3>
              <p className="text-sm text-gray-600 dark:text-gray-300">
                Choose how you want to see the test results
              </p>
            </div>
          </div>
          
          <div className="flex items-center space-x-2 bg-white dark:bg-gray-800 rounded-lg p-1 shadow-sm">
            <Button
              variant={viewMode === 'developer' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => onViewModeChange('developer')}
              className={`relative transition-all duration-200 ${
                viewMode === 'developer' 
                  ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-md' 
                  : 'hover:bg-gray-100 dark:hover:bg-gray-700'
              }`}
              data-testid="developer-mode-button"
            >
              <i className="fas fa-code mr-2"></i>
              Developer Mode
              {viewMode === 'developer' && (
                <Badge variant="secondary" className="ml-2 bg-blue-100 text-blue-800">
                  Active
                </Badge>
              )}
            </Button>
            
            <Button
              variant={viewMode === 'business' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => onViewModeChange('business')}
              className={`relative transition-all duration-200 ${
                viewMode === 'business' 
                  ? 'bg-green-600 hover:bg-green-700 text-white shadow-md' 
                  : 'hover:bg-gray-100 dark:hover:bg-gray-700'
              }`}
              data-testid="business-mode-button"
            >
              <i className="fas fa-user-tie mr-2"></i>
              Business Mode
              {viewMode === 'business' && (
                <Badge variant="secondary" className="ml-2 bg-green-100 text-green-800">
                  Active
                </Badge>
              )}
            </Button>
          </div>
        </div>
        
        {/* Mode Descriptions */}
        <div className="mt-3 grid grid-cols-2 gap-4 text-xs">
          <div className={`p-2 rounded ${viewMode === 'developer' ? 'bg-blue-100 dark:bg-blue-900' : 'bg-gray-50 dark:bg-gray-800'}`}>
            <div className="font-medium text-gray-900 dark:text-white mb-1">Developer Mode</div>
            <div className="text-gray-600 dark:text-gray-300">
              Technical details, full request/response data, headers, timing, and debugging information
            </div>
          </div>
          <div className={`p-2 rounded ${viewMode === 'business' ? 'bg-green-100 dark:bg-green-900' : 'bg-gray-50 dark:bg-gray-800'}`}>
            <div className="font-medium text-gray-900 dark:text-white mb-1">Business Mode</div>
            <div className="text-gray-600 dark:text-gray-300">
              Simplified view focusing on test results, status, and business-friendly summaries
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}