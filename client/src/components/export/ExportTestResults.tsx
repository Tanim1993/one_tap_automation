import React, { useState } from 'react';
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import type { TestExecution } from "@shared/schema";

interface ExportTestResultsProps {
  execution?: TestExecution;
  executions?: TestExecution[];
  isBulkExport?: boolean;
}

const EXPORT_FORMATS = [
  { value: 'json', label: 'JSON', icon: 'fa-file-code', description: 'Machine-readable format' },
  { value: 'csv', label: 'CSV', icon: 'fa-file-csv', description: 'Spreadsheet compatible' },
  { value: 'xlsx', label: 'Excel', icon: 'fa-file-excel', description: 'Microsoft Excel format' },
  { value: 'html', label: 'HTML Report', icon: 'fa-file-code', description: 'Web-ready report' },
  { value: 'pdf', label: 'PDF', icon: 'fa-file-pdf', description: 'Printable document' },
  { value: 'xml', label: 'XML', icon: 'fa-file-code', description: 'Structured data format' }
];

export function ExportTestResults({ execution, executions = [], isBulkExport = false }: ExportTestResultsProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const [selectedFormat, setSelectedFormat] = useState('json');
  const [includeMetadata, setIncludeMetadata] = useState(true);
  const [selectedExecutions, setSelectedExecutions] = useState<string[]>([]);
  const [filters, setFilters] = useState({
    statusFilter: '',
    methodFilter: '',
    minDuration: '',
    maxDuration: ''
  });

  // Fetch export history
  const { data: exportHistory = [] } = useQuery({
    queryKey: ['/api/user/exports'],
    enabled: !!user,
  });

  // Single execution export mutation
  const exportMutation = useMutation({
    mutationFn: async () => {
      if (!execution) return;
      
      const response = await apiRequest('POST', `/api/user/executions/${execution.id}/export`, {
        format: selectedFormat,
        includeMetadata,
        filters: Object.fromEntries(
          Object.entries(filters).filter(([_, value]) => value !== '')
        )
      });
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/user/exports'] });
      toast({
        title: "Export Complete",
        description: `Test results exported as ${selectedFormat.toUpperCase()}`,
      });
      
      // Trigger download
      if (data?.downloadUrl) {
        const link = document.createElement('a');
        link.href = data.downloadUrl;
        link.download = data.fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
      
      setIsOpen(false);
    },
    onError: (error: any) => {
      toast({
        title: "Export Failed",
        description: error.message || "Failed to export test results",
        variant: "destructive",
      });
    },
  });

  // Bulk export mutation
  const bulkExportMutation = useMutation({
    mutationFn: async () => {
      const executionIds = isBulkExport ? selectedExecutions : [execution?.id].filter(Boolean);
      
      const response = await apiRequest('POST', '/api/user/export/bulk', {
        executionIds,
        format: selectedFormat,
        includeMetadata,
        filters: Object.fromEntries(
          Object.entries(filters).filter(([_, value]) => value !== '')
        )
      });
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/user/exports'] });
      toast({
        title: "Bulk Export Complete",
        description: `${selectedExecutions.length} test executions exported as ${selectedFormat.toUpperCase()}`,
      });
      
      // Trigger download
      if (data?.downloadUrl) {
        const link = document.createElement('a');
        link.href = data.downloadUrl;
        link.download = data.fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
      
      setIsOpen(false);
    },
    onError: (error: any) => {
      toast({
        title: "Bulk Export Failed",
        description: error.message || "Failed to export test results",
        variant: "destructive",
      });
    },
  });

  const handleExport = () => {
    if (isBulkExport) {
      if (selectedExecutions.length === 0) {
        toast({
          title: "No Executions Selected",
          description: "Please select at least one test execution to export",
          variant: "destructive",
        });
        return;
      }
      bulkExportMutation.mutate();
    } else {
      exportMutation.mutate();
    }
  };

  return (
    <div className="space-y-4">
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogTrigger asChild>
          <Button variant="outline" data-testid="export-button">
            <i className="fas fa-download mr-2"></i>
            {isBulkExport ? 'Bulk Export' : 'Export Results'}
          </Button>
        </DialogTrigger>
        
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center space-x-2">
              <i className="fas fa-download text-blue-600"></i>
              <span>{isBulkExport ? 'Bulk Export Test Results' : 'Export Test Results'}</span>
            </DialogTitle>
            <DialogDescription>
              {isBulkExport 
                ? 'Export multiple test executions in your preferred format'
                : 'Export test results in your preferred format with optional filters'
              }
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6">
            {/* Execution Selection for Bulk Export */}
            {isBulkExport && (
              <div className="space-y-3">
                <Label>Select Test Executions</Label>
                <div className="max-h-48 overflow-y-auto border rounded-md p-3 space-y-2">
                  {executions.map((exec) => (
                    <div key={exec.id} className="flex items-center space-x-3">
                      <Checkbox
                        id={exec.id}
                        checked={selectedExecutions.includes(exec.id)}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            setSelectedExecutions([...selectedExecutions, exec.id]);
                          } else {
                            setSelectedExecutions(selectedExecutions.filter(id => id !== exec.id));
                          }
                        }}
                      />
                      <label htmlFor={exec.id} className="flex-1 cursor-pointer">
                        <div className="text-sm font-medium">
                          {exec.projectId} - {new Date(exec.startedAt!).toLocaleDateString()}
                        </div>
                        <div className="text-xs text-gray-500">
                          Status: {exec.status} • Duration: {exec.duration || 0}ms
                        </div>
                      </label>
                    </div>
                  ))}
                </div>
                <div className="text-sm text-gray-500">
                  {selectedExecutions.length} of {executions.length} executions selected
                </div>
              </div>
            )}

            {/* Export Format Selection */}
            <div className="space-y-3">
              <Label>Export Format</Label>
              <div className="grid grid-cols-2 gap-3">
                {EXPORT_FORMATS.map((format) => (
                  <div
                    key={format.value}
                    className={`p-3 border rounded-lg cursor-pointer transition-all ${
                      selectedFormat === format.value
                        ? 'border-blue-500 bg-blue-50 ring-1 ring-blue-500'
                        : 'hover:border-gray-300'
                    }`}
                    onClick={() => setSelectedFormat(format.value)}
                  >
                    <div className="flex items-center space-x-3">
                      <i className={`fas ${format.icon} text-lg`}></i>
                      <div>
                        <div className="font-medium">{format.label}</div>
                        <div className="text-xs text-gray-500">{format.description}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Export Options */}
            <div className="space-y-4">
              <Label>Export Options</Label>
              
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="metadata"
                  checked={includeMetadata}
                  onCheckedChange={setIncludeMetadata}
                />
                <label htmlFor="metadata" className="text-sm cursor-pointer">
                  Include metadata (timestamps, execution details, etc.)
                </label>
              </div>

              {/* Filters */}
              <div className="space-y-3">
                <div className="text-sm font-medium">Filters (Optional)</div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="status-filter" className="text-xs">Status Filter</Label>
                    <Select value={filters.statusFilter} onValueChange={(value) => 
                      setFilters({ ...filters, statusFilter: value })
                    }>
                      <SelectTrigger>
                        <SelectValue placeholder="All statuses" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">All statuses</SelectItem>
                        <SelectItem value="passed">Passed only</SelectItem>
                        <SelectItem value="failed">Failed only</SelectItem>
                        <SelectItem value="skipped">Skipped only</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="method-filter" className="text-xs">HTTP Method</Label>
                    <Select value={filters.methodFilter} onValueChange={(value) => 
                      setFilters({ ...filters, methodFilter: value })
                    }>
                      <SelectTrigger>
                        <SelectValue placeholder="All methods" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">All methods</SelectItem>
                        <SelectItem value="GET">GET</SelectItem>
                        <SelectItem value="POST">POST</SelectItem>
                        <SelectItem value="PUT">PUT</SelectItem>
                        <SelectItem value="DELETE">DELETE</SelectItem>
                        <SelectItem value="PATCH">PATCH</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="min-duration" className="text-xs">Min Duration (ms)</Label>
                    <Input
                      id="min-duration"
                      type="number"
                      placeholder="0"
                      value={filters.minDuration}
                      onChange={(e) => setFilters({ ...filters, minDuration: e.target.value })}
                    />
                  </div>

                  <div>
                    <Label htmlFor="max-duration" className="text-xs">Max Duration (ms)</Label>
                    <Input
                      id="max-duration"
                      type="number"
                      placeholder="∞"
                      value={filters.maxDuration}
                      onChange={(e) => setFilters({ ...filters, maxDuration: e.target.value })}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleExport}
              disabled={exportMutation.isPending || bulkExportMutation.isPending}
              data-testid="confirm-export"
            >
              {(exportMutation.isPending || bulkExportMutation.isPending) ? (
                <>
                  <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full mr-2"></div>
                  Exporting...
                </>
              ) : (
                <>
                  <i className="fas fa-download mr-2"></i>
                  Export {selectedFormat.toUpperCase()}
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Export History */}
      {exportHistory.length > 0 && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="text-sm flex items-center space-x-2">
              <i className="fas fa-history text-gray-600"></i>
              <span>Recent Exports</span>
            </CardTitle>
            <CardDescription>
              Your recently exported files
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-32 overflow-y-auto">
              {exportHistory.slice(0, 5).map((exportItem: any) => (
                <div key={exportItem.id} className="flex items-center justify-between text-sm">
                  <div className="flex items-center space-x-2">
                    <Badge variant="outline" className="text-xs">
                      {exportItem.format?.toUpperCase()}
                    </Badge>
                    <span className="text-gray-600">{exportItem.fileName}</span>
                  </div>
                  <div className="text-gray-500 text-xs">
                    {new Date(exportItem.createdAt).toLocaleDateString()}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}