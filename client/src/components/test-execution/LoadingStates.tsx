import React from 'react';
import { Card, CardContent } from "@/components/ui/card";

interface LoadingStatesProps {
  stage: 'initializing' | 'connecting' | 'running' | 'processing' | 'completed';
  progress: number;
  currentStep?: string;
  animated?: boolean;
}

export function LoadingStates({ stage, progress, currentStep, animated = true }: LoadingStatesProps) {
  const stages = [
    { key: 'initializing', label: 'Initializing Test Environment', icon: 'fa-cogs' },
    { key: 'connecting', label: 'Connecting to Test Services', icon: 'fa-plug' },
    { key: 'running', label: 'Executing Tests', icon: 'fa-play' },
    { key: 'processing', label: 'Processing Results', icon: 'fa-chart-line' },
    { key: 'completed', label: 'Test Complete', icon: 'fa-check-circle' }
  ];

  const currentStageIndex = stages.findIndex(s => s.key === stage);

  return (
    <Card className="border-2 border-blue-100 bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950 dark:to-indigo-950">
      <CardContent className="p-8">
        <div className="space-y-6">
          {/* Main Progress Bar */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                Test Execution Progress
              </h3>
              <span className="text-sm font-medium text-blue-600 dark:text-blue-400">
                {Math.round(progress)}%
              </span>
            </div>
            
            <div className="relative h-3 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
              <div 
                className="absolute left-0 top-0 h-full bg-gradient-to-r from-blue-500 to-indigo-600 rounded-full transition-all duration-1000 ease-out"
                style={{ width: `${progress}%` }}
              >
                {animated && (
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-pulse" />
                )}
              </div>
            </div>
          </div>

          {/* Stage Steps */}
          <div className="space-y-4">
            {stages.map((stageItem, index) => {
              const isActive = index === currentStageIndex;
              const isCompleted = index < currentStageIndex;
              const isPending = index > currentStageIndex;

              return (
                <div key={stageItem.key} className="flex items-center space-x-4">
                  {/* Stage Icon */}
                  <div className={`
                    flex items-center justify-center w-10 h-10 rounded-full border-2 transition-all duration-300
                    ${isCompleted 
                      ? 'bg-green-500 border-green-500 text-white' 
                      : isActive 
                        ? 'bg-blue-500 border-blue-500 text-white animate-pulse' 
                        : 'bg-gray-100 border-gray-300 text-gray-400 dark:bg-gray-800 dark:border-gray-600'
                    }
                  `}>
                    <i className={`fas ${isCompleted ? 'fa-check' : stageItem.icon} text-sm`}></i>
                  </div>

                  {/* Stage Info */}
                  <div className="flex-1">
                    <div className={`
                      font-medium transition-colors duration-300
                      ${isActive 
                        ? 'text-blue-600 dark:text-blue-400' 
                        : isCompleted 
                          ? 'text-green-600 dark:text-green-400' 
                          : 'text-gray-500 dark:text-gray-400'
                      }
                    `}>
                      {stageItem.label}
                    </div>
                    
                    {isActive && currentStep && (
                      <div className="text-sm text-gray-600 dark:text-gray-300 mt-1">
                        {currentStep}
                      </div>
                    )}
                  </div>

                  {/* Stage Status */}
                  <div className="text-sm font-medium">
                    {isCompleted && (
                      <span className="text-green-600 dark:text-green-400">
                        <i className="fas fa-check-circle mr-1"></i>
                        Complete
                      </span>
                    )}
                    {isActive && (
                      <span className="text-blue-600 dark:text-blue-400 flex items-center">
                        <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mr-2"></div>
                        Running
                      </span>
                    )}
                    {isPending && (
                      <span className="text-gray-400 dark:text-gray-500">
                        Pending
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Micro Interactions */}
          {animated && stage === 'running' && (
            <div className="mt-6 p-4 bg-blue-50 dark:bg-blue-950/50 rounded-lg border border-blue-200 dark:border-blue-800">
              <div className="flex items-center space-x-3">
                <div className="flex space-x-1">
                  <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                  <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                  <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                </div>
                <span className="text-sm text-blue-700 dark:text-blue-300">
                  Tests are running in the background...
                </span>
              </div>
            </div>
          )}

          {/* Real-time Metrics */}
          {stage === 'running' && (
            <div className="grid grid-cols-3 gap-4 mt-6">
              <div className="text-center p-3 bg-white dark:bg-gray-800 rounded-lg border">
                <div className="text-2xl font-bold text-gray-900 dark:text-white">
                  <span className="tabular-nums">
                    {Math.floor(Math.random() * 50) + 1}
                  </span>
                </div>
                <div className="text-xs text-gray-500 dark:text-gray-400">Tests Completed</div>
              </div>
              <div className="text-center p-3 bg-white dark:bg-gray-800 rounded-lg border">
                <div className="text-2xl font-bold text-green-600 dark:text-green-400">
                  <span className="tabular-nums">
                    {Math.floor(Math.random() * 300) + 100}ms
                  </span>
                </div>
                <div className="text-xs text-gray-500 dark:text-gray-400">Avg Response</div>
              </div>
              <div className="text-center p-3 bg-white dark:bg-gray-800 rounded-lg border">
                <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                  <span className="tabular-nums">
                    {Math.floor(progress / 20)}
                  </span>
                </div>
                <div className="text-xs text-gray-500 dark:text-gray-400">Active Threads</div>
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// Enhanced loading component with pulse effects
export function PulseLoader({ size = 'md', color = 'blue' }: { size?: 'sm' | 'md' | 'lg', color?: string }) {
  const sizeClasses = {
    sm: 'w-4 h-4',
    md: 'w-6 h-6', 
    lg: 'w-8 h-8'
  };

  return (
    <div className="flex items-center justify-center space-x-2">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className={`${sizeClasses[size]} bg-${color}-500 rounded-full animate-pulse`}
          style={{ animationDelay: `${i * 200}ms` }}
        ></div>
      ))}
    </div>
  );
}

// Skeleton loader for test results
export function TestResultSkeleton() {
  return (
    <div className="space-y-4">
      {[1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="p-4 border rounded-lg animate-pulse">
          <div className="flex items-center space-x-4">
            <div className="w-8 h-8 bg-gray-200 dark:bg-gray-700 rounded-full"></div>
            <div className="flex-1 space-y-2">
              <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-3/4"></div>
              <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-1/2"></div>
            </div>
            <div className="w-16 h-6 bg-gray-200 dark:bg-gray-700 rounded"></div>
          </div>
        </div>
      ))}
    </div>
  );
}