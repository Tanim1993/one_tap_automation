import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";

interface ApiDetailViewProps {
  result: {
    name: string;
    method: string;
    url: string;
    status: string;
    responseTime: number;
    statusCode: number;
    responseSize: string;
    assertions?: any[];
    error?: string;
    request?: any;
    response?: any;
  };
  index: number;
}

export function ApiDetailView({ result, index }: ApiDetailViewProps) {
  const [isOpen, setIsOpen] = useState(false);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'passed': return 'bg-green-500';
      case 'failed': return 'bg-red-500';
      case 'skipped': return 'bg-yellow-500';
      default: return 'bg-gray-500';
    }
  };

  const getMethodColor = (method: string) => {
    switch (method?.toLowerCase()) {
      case 'get': return 'bg-blue-500';
      case 'post': return 'bg-green-500';
      case 'put': return 'bg-orange-500';
      case 'delete': return 'bg-red-500';
      case 'patch': return 'bg-purple-500';
      default: return 'bg-gray-500';
    }
  };

  const formatJson = (obj: any) => {
    if (!obj) return 'No data available';
    try {
      return JSON.stringify(obj, null, 2);
    } catch {
      return String(obj);
    }
  };

  const getDisplayUrl = (url: any) => {
    if (typeof url === 'string') return url;
    if (typeof url === 'object' && url.raw) return url.raw;
    if (typeof url === 'object' && url.host && url.path) {
      const protocol = url.protocol || 'https';
      const host = Array.isArray(url.host) ? url.host.join('.') : url.host;
      const path = Array.isArray(url.path) ? '/' + url.path.join('/') : url.path;
      return `${protocol}://${host}${path}`;
    }
    return 'URL not available';
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Card 
          className="cursor-pointer transition-all duration-200 hover:shadow-lg hover:border-blue-300"
          data-testid={`api-card-${index}`}
        >
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className={`w-3 h-3 rounded-full ${getStatusColor(result.status)}`}></div>
                <Badge 
                  className={`${getMethodColor(result.method)} text-white text-xs px-2 py-1`}
                >
                  {result.method}
                </Badge>
                <span className="font-medium text-gray-900 truncate max-w-xs">
                  {result.name}
                </span>
              </div>
              
              <div className="flex items-center space-x-4 text-sm text-gray-600">
                <span className="flex items-center space-x-1">
                  <i className="fas fa-clock text-xs"></i>
                  <span>{result.responseTime}ms</span>
                </span>
                <span className={`font-medium ${result.status === 'passed' ? 'text-green-600' : 'text-red-600'}`}>
                  {result.statusCode}
                </span>
                <i className="fas fa-external-link-alt text-gray-400"></i>
              </div>
            </div>
          </CardContent>
        </Card>
      </DialogTrigger>

      <DialogContent className="max-w-6xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-3">
            <Badge className={`${getMethodColor(result.method)} text-white`}>
              {result.method}
            </Badge>
            <span>{result.name}</span>
            <div className={`w-3 h-3 rounded-full ${getStatusColor(result.status)}`}></div>
          </DialogTitle>
          <DialogDescription className="font-mono text-sm bg-gray-100 p-2 rounded">
            {getDisplayUrl(result.url || result.request?.url)}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Status Summary */}
          <div className="grid grid-cols-4 gap-4">
            <Card>
              <CardContent className="p-3">
                <div className="text-center">
                  <div className="text-lg font-bold text-gray-900">{result.statusCode}</div>
                  <div className="text-xs text-gray-600">Status Code</div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-3">
                <div className="text-center">
                  <div className="text-lg font-bold text-blue-600">{result.responseTime}ms</div>
                  <div className="text-xs text-gray-600">Response Time</div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-3">
                <div className="text-center">
                  <div className="text-lg font-bold text-purple-600">{result.responseSize}</div>
                  <div className="text-xs text-gray-600">Response Size</div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-3">
                <div className="text-center">
                  <div className={`text-lg font-bold ${result.status === 'passed' ? 'text-green-600' : 'text-red-600'}`}>
                    {result.status === 'passed' ? 'PASS' : 'FAIL'}
                  </div>
                  <div className="text-xs text-gray-600">Result</div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Detailed View Tabs */}
          <Tabs defaultValue="request" className="w-full">
            <TabsList className="grid w-full grid-cols-5">
              <TabsTrigger value="request" data-testid="tab-request">Request</TabsTrigger>
              <TabsTrigger value="response" data-testid="tab-response">Response</TabsTrigger>
              <TabsTrigger value="headers" data-testid="tab-headers">Headers</TabsTrigger>
              <TabsTrigger value="tests" data-testid="tab-tests">Tests</TabsTrigger>
              <TabsTrigger value="timeline" data-testid="tab-timeline">Timeline</TabsTrigger>
            </TabsList>

            <TabsContent value="request" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">Request Details</CardTitle>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-64 w-full">
                    <pre className="text-sm bg-gray-50 p-3 rounded">
                      {formatJson(result.request)}
                    </pre>
                  </ScrollArea>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="response" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">Response Body</CardTitle>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-64 w-full">
                    <pre className="text-sm bg-gray-50 p-3 rounded">
                      {formatJson(result.response?.body || result.response)}
                    </pre>
                  </ScrollArea>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="headers" className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm">Request Headers</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ScrollArea className="h-48 w-full">
                      <pre className="text-sm bg-gray-50 p-3 rounded">
                        {formatJson(result.request?.headers)}
                      </pre>
                    </ScrollArea>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm">Response Headers</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ScrollArea className="h-48 w-full">
                      <pre className="text-sm bg-gray-50 p-3 rounded">
                        {formatJson(result.response?.headers)}
                      </pre>
                    </ScrollArea>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="tests" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm flex items-center space-x-2">
                    <i className="fas fa-vial"></i>
                    <span>Test Results</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {result.assertions && result.assertions.length > 0 ? (
                    <div className="space-y-2">
                      {result.assertions.map((assertion: any, idx: number) => (
                        <div key={idx} className="flex items-center space-x-3 p-2 border rounded">
                          <div className={`w-3 h-3 rounded-full ${assertion.error ? 'bg-red-500' : 'bg-green-500'}`}></div>
                          <span className="text-sm font-medium">{assertion.assertion}</span>
                          {assertion.error && (
                            <span className="text-sm text-red-600 ml-auto">{assertion.error.message}</span>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8 text-gray-500">
                      <i className="fas fa-flask text-2xl mb-2"></i>
                      <p>No test assertions found</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="timeline" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">Execution Timeline</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex items-center space-x-3">
                      <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                      <span className="text-sm">Request sent</span>
                      <span className="text-xs text-gray-500 ml-auto">0ms</span>
                    </div>
                    <div className="flex items-center space-x-3">
                      <div className="w-2 h-2 bg-yellow-500 rounded-full"></div>
                      <span className="text-sm">Response received</span>
                      <span className="text-xs text-gray-500 ml-auto">{result.responseTime}ms</span>
                    </div>
                    <div className="flex items-center space-x-3">
                      <div className={`w-2 h-2 rounded-full ${result.status === 'passed' ? 'bg-green-500' : 'bg-red-500'}`}></div>
                      <span className="text-sm">Tests completed</span>
                      <span className="text-xs text-gray-500 ml-auto">{result.responseTime + 10}ms</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          {result.error && (
            <Card className="border-red-200 bg-red-50">
              <CardHeader>
                <CardTitle className="text-sm text-red-700 flex items-center space-x-2">
                  <i className="fas fa-exclamation-triangle"></i>
                  <span>Error Details</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-red-600 font-mono">{result.error}</p>
              </CardContent>
            </Card>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}