import React, { useState, useEffect } from 'react';
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import type { DashboardWidget } from "@shared/schema";

interface WidgetProps {
  widget: DashboardWidget;
  onUpdate: (widget: DashboardWidget) => void;
  onDelete: (widgetId: string) => void;
}

interface ChartData {
  labels: string[];
  datasets: Array<{
    label: string;
    data: number[];
    backgroundColor?: string[];
    borderColor?: string;
  }>;
}

const WIDGET_TYPES = [
  { value: 'metric', label: 'Metric Card', icon: 'fa-chart-simple' },
  { value: 'chart', label: 'Chart', icon: 'fa-chart-line' },
  { value: 'timeline', label: 'Timeline', icon: 'fa-clock' },
  { value: 'summary', label: 'Summary', icon: 'fa-list-check' },
  { value: 'activity', label: 'Recent Activity', icon: 'fa-activity' }
];

function MetricWidget({ widget }: { widget: DashboardWidget }) {
  const config = widget.config as any;
  
  return (
    <Card className="h-full">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-gray-600 dark:text-gray-400">
          {widget.title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold text-gray-900 dark:text-white">
          {config.value || '0'}
        </div>
        <div className="flex items-center mt-2">
          {config.trend && (
            <Badge variant={config.trend > 0 ? "default" : "destructive"} className="text-xs">
              <i className={`fas ${config.trend > 0 ? 'fa-arrow-up' : 'fa-arrow-down'} mr-1`}></i>
              {Math.abs(config.trend)}%
            </Badge>
          )}
          <span className="text-sm text-gray-500 dark:text-gray-400 ml-2">
            {config.subtitle || 'vs last period'}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

function ChartWidget({ widget }: { widget: DashboardWidget }) {
  const config = widget.config as any;
  const data = config.data as ChartData;
  
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="text-lg">{widget.title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {data?.datasets?.map((dataset, index) => (
            <div key={index} className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">{dataset.label}</span>
                <span className="text-sm text-gray-500">
                  {dataset.data[dataset.data.length - 1]}
                </span>
              </div>
              <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full">
                <div 
                  className="h-2 bg-blue-500 rounded-full transition-all duration-500"
                  style={{ 
                    width: `${Math.min((dataset.data[dataset.data.length - 1] / Math.max(...dataset.data)) * 100, 100)}%` 
                  }}
                ></div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function TimelineWidget({ widget }: { widget: DashboardWidget }) {
  const config = widget.config as any;
  const events = config.events || [];
  
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="text-lg">{widget.title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4 max-h-64 overflow-y-auto">
          {events.map((event: any, index: number) => (
            <div key={index} className="flex items-start space-x-3">
              <div className={`
                w-2 h-2 rounded-full mt-2 flex-shrink-0
                ${event.type === 'success' ? 'bg-green-500' : 
                  event.type === 'error' ? 'bg-red-500' : 'bg-blue-500'}
              `}></div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 dark:text-white">
                  {event.title}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {event.timestamp}
                </p>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function SummaryWidget({ widget }: { widget: DashboardWidget }) {
  const config = widget.config as any;
  const stats = config.stats || {};
  
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="text-lg">{widget.title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-4">
          {Object.entries(stats).map(([key, value]) => (
            <div key={key} className="text-center">
              <div className="text-xl font-bold text-gray-900 dark:text-white">
                {value as string}
              </div>
              <div className="text-xs text-gray-500 dark:text-gray-400 capitalize">
                {key.replace(/([A-Z])/g, ' $1').trim()}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function WidgetComponent({ widget, onUpdate, onDelete }: WidgetProps) {
  const renderWidget = () => {
    switch (widget.type) {
      case 'metric':
        return <MetricWidget widget={widget} />;
      case 'chart':
        return <ChartWidget widget={widget} />;
      case 'timeline':
        return <TimelineWidget widget={widget} />;
      case 'summary':
        return <SummaryWidget widget={widget} />;
      default:
        return <MetricWidget widget={widget} />;
    }
  };

  return (
    <div className="relative group">
      {renderWidget()}
      <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
        <div className="flex space-x-1">
          <Button
            size="sm"
            variant="ghost"
            className="w-6 h-6 p-0"
            onClick={() => onUpdate(widget)}
          >
            <i className="fas fa-edit text-xs"></i>
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="w-6 h-6 p-0 text-red-500 hover:text-red-700"
            onClick={() => onDelete(widget.id)}
          >
            <i className="fas fa-trash text-xs"></i>
          </Button>
        </div>
      </div>
    </div>
  );
}

export function CustomizableDashboard() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingWidget, setEditingWidget] = useState<DashboardWidget | null>(null);
  const [newWidget, setNewWidget] = useState({
    type: 'metric',
    title: '',
    config: {},
    position: { x: 0, y: 0, width: 1, height: 1 }
  });

  // Fetch user's dashboard widgets
  const { data: widgets = [], isLoading } = useQuery({
    queryKey: ['/api/user/dashboard/widgets'],
    enabled: !!user,
  });

  // Create widget mutation
  const createWidgetMutation = useMutation({
    mutationFn: async (widget: any) => {
      const response = await apiRequest('POST', '/api/user/dashboard/widgets', widget);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/user/dashboard/widgets'] });
      setIsCreateModalOpen(false);
      setNewWidget({
        type: 'metric',
        title: '',
        config: {},
        position: { x: 0, y: 0, width: 1, height: 1 }
      });
      toast({
        title: "Widget Created",
        description: "Your dashboard widget has been created successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create widget. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Update widget mutation
  const updateWidgetMutation = useMutation({
    mutationFn: async ({ id, ...widget }: any) => {
      const response = await apiRequest('PUT', `/api/user/dashboard/widgets/${id}`, widget);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/user/dashboard/widgets'] });
      setEditingWidget(null);
      toast({
        title: "Widget Updated",
        description: "Your dashboard widget has been updated successfully.",
      });
    },
  });

  // Delete widget mutation
  const deleteWidgetMutation = useMutation({
    mutationFn: async (widgetId: string) => {
      await apiRequest('DELETE', `/api/user/dashboard/widgets/${widgetId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/user/dashboard/widgets'] });
      toast({
        title: "Widget Deleted",
        description: "Your dashboard widget has been deleted successfully.",
      });
    },
  });

  const handleCreateWidget = () => {
    const config = generateDefaultConfig(newWidget.type);
    createWidgetMutation.mutate({
      ...newWidget,
      config,
      userId: user?.id
    });
  };

  const handleUpdateWidget = (widget: DashboardWidget) => {
    setEditingWidget(widget);
  };

  const handleDeleteWidget = (widgetId: string) => {
    if (confirm('Are you sure you want to delete this widget?')) {
      deleteWidgetMutation.mutate(widgetId);
    }
  };

  const generateDefaultConfig = (type: string) => {
    switch (type) {
      case 'metric':
        return {
          value: '0',
          subtitle: 'Total count',
          trend: 0
        };
      case 'chart':
        return {
          data: {
            labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
            datasets: [{
              label: 'Test Results',
              data: [12, 19, 3, 5, 2],
              backgroundColor: ['#3B82F6']
            }]
          }
        };
      case 'timeline':
        return {
          events: [
            { title: 'Test completed successfully', timestamp: '5 minutes ago', type: 'success' },
            { title: 'New project created', timestamp: '1 hour ago', type: 'info' }
          ]
        };
      case 'summary':
        return {
          stats: {
            totalTests: '150',
            passRate: '94%',
            avgTime: '2.3s',
            lastRun: 'Today'
          }
        };
      default:
        return {};
    }
  };

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-1/4"></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-32 bg-gray-200 dark:bg-gray-700 rounded-lg"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
            Dashboard Insights
          </h2>
          <p className="text-gray-600 dark:text-gray-400">
            Customize your dashboard with widgets that matter to you
          </p>
        </div>
        
        <Dialog open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen}>
          <DialogTrigger asChild>
            <Button>
              <i className="fas fa-plus mr-2"></i>
              Add Widget
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add New Widget</DialogTitle>
              <DialogDescription>
                Create a new dashboard widget to track your test insights
              </DialogDescription>
            </DialogHeader>
            
            <div className="space-y-4">
              <div>
                <Label htmlFor="widget-title">Widget Title</Label>
                <Input
                  id="widget-title"
                  value={newWidget.title}
                  onChange={(e) => setNewWidget({ ...newWidget, title: e.target.value })}
                  placeholder="Enter widget title"
                />
              </div>
              
              <div>
                <Label htmlFor="widget-type">Widget Type</Label>
                <Select
                  value={newWidget.type}
                  onValueChange={(value) => setNewWidget({ ...newWidget, type: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select widget type" />
                  </SelectTrigger>
                  <SelectContent>
                    {WIDGET_TYPES.map((type) => (
                      <SelectItem key={type.value} value={type.value}>
                        <div className="flex items-center space-x-2">
                          <i className={`fas ${type.icon}`}></i>
                          <span>{type.label}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsCreateModalOpen(false)}>
                Cancel
              </Button>
              <Button 
                onClick={handleCreateWidget}
                disabled={!newWidget.title || createWidgetMutation.isPending}
              >
                {createWidgetMutation.isPending ? 'Creating...' : 'Create Widget'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {widgets.length === 0 ? (
        <div className="text-center py-12">
          <i className="fas fa-chart-line text-gray-400 text-6xl mb-4"></i>
          <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
            No Widgets Yet
          </h3>
          <p className="text-gray-600 dark:text-gray-400 mb-6">
            Create your first widget to start tracking test insights
          </p>
          <Button onClick={() => setIsCreateModalOpen(true)}>
            <i className="fas fa-plus mr-2"></i>
            Add Your First Widget
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {widgets.map((widget: DashboardWidget) => (
            <WidgetComponent
              key={widget.id}
              widget={widget}
              onUpdate={handleUpdateWidget}
              onDelete={handleDeleteWidget}
            />
          ))}
        </div>
      )}
    </div>
  );
}