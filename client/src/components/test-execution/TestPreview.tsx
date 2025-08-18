import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

interface TestItem {
  name: string;
  method: string;
  url?: string;
  folder?: string;
  selected: boolean;
}

interface TestPreviewProps {
  projectName: string;
  testingTool: string;
  collection: any;
  onRunTests: (config: RunConfig) => void;
  onToggleTest: (index: number) => void;
}

interface RunConfig {
  iterations: number;
  delay: number;
  selectedTests: number[];
}

export function TestPreview({ projectName, testingTool, collection, onRunTests, onToggleTest }: TestPreviewProps) {
  const [tests, setTests] = useState<TestItem[]>(() => {
    const testItems: TestItem[] = [];
    
    // Parse collection to extract test items
    if (collection?.item) {
      const parseItems = (items: any[], folder = "") => {
        items.forEach((item, index) => {
          if (item.item) {
            // It's a folder
            parseItems(item.item, item.name);
          } else {
            // It's a request
            testItems.push({
              name: item.name || `Test ${index + 1}`,
              method: item.request?.method || 'GET',
              url: item.request?.url?.raw || item.request?.url || '',
              folder: folder || undefined,
              selected: true
            });
          }
        });
      };
      parseItems(collection.item);
    }
    return testItems;
  });

  const handleSelectAll = () => {
    setTests(prev => prev.map(test => ({ ...test, selected: true })));
  };

  const handleDeselectAll = () => {
    setTests(prev => prev.map(test => ({ ...test, selected: false })));
  };

  const handleToggleTest = (index: number) => {
    setTests(prev => prev.map((test, i) => 
      i === index ? { ...test, selected: !test.selected } : test
    ));
  };

  const getMethodColor = (method: string) => {
    switch (method.toUpperCase()) {
      case 'GET': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'POST': return 'bg-green-100 text-green-800 border-green-200';
      case 'PUT': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'PATCH': return 'bg-orange-100 text-orange-800 border-orange-200';
      case 'DELETE': return 'bg-red-100 text-red-800 border-red-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const selectedCount = tests.filter(item => item.selected).length;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <i className="fas fa-list-check text-blue-600"></i>
          <span>Test Collection Preview</span>
        </CardTitle>
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-600">
            Review and select tests to run from your collection
          </p>
          <div className="flex items-center space-x-4">
            <span className="text-sm text-gray-600">
              {selectedCount} of {tests.length} tests selected
            </span>
            <div className="flex space-x-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleSelectAll}
                disabled={selectedCount === tests.length}
                data-testid="button-select-all"
              >
                Select All
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleDeselectAll}
                disabled={selectedCount === 0}
                data-testid="button-deselect-all"
              >
                Deselect All
              </Button>
            </div>
            <Badge variant="outline" className="capitalize">
              {testingTool}
            </Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {/* Collection Info */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-blue-500 rounded-lg flex items-center justify-center">
              <i className="fas fa-folder text-white"></i>
            </div>
            <div>
              <h3 className="font-semibold text-blue-900">{collection?.info?.name || projectName}</h3>
              <p className="text-sm text-blue-700">
                {collection?.info?.description || `${testingTool} collection with ${tests.length} tests`}
              </p>
            </div>
          </div>
        </div>

        {/* Test List */}
        <div className="space-y-3 max-h-96 overflow-y-auto">
          {tests.map((test, index) => (
            <div
              key={index}
              className={`border rounded-lg p-3 transition-all cursor-pointer ${
                test.selected 
                  ? 'border-blue-200 bg-blue-50' 
                  : 'border-gray-200 bg-gray-50 opacity-60'
              }`}
              onClick={() => handleToggleTest(index)}
              data-testid={`test-item-${index}`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className={`w-4 h-4 rounded border-2 flex items-center justify-center ${
                    test.selected 
                      ? 'bg-blue-500 border-blue-500' 
                      : 'border-gray-300'
                  }`}>
                    {test.selected && (
                      <i className="fas fa-check text-white text-[10px]"></i>
                    )}
                  </div>
                  <div>
                    <div className="flex items-center space-x-2">
                      <Badge 
                        variant="outline" 
                        className={`text-xs font-mono ${getMethodColor(test.method)}`}
                      >
                        {test.method}
                      </Badge>
                      <span className="font-medium text-gray-900">{test.name}</span>
                      {test.folder && (
                        <Badge variant="secondary" className="text-xs">
                          {test.folder}
                        </Badge>
                      )}
                    </div>
                    {test.url && (
                      <p className="text-sm text-gray-500 font-mono mt-1">{test.url}</p>
                    )}
                  </div>
                </div>
                <div className="text-xs text-gray-400">
                  Click to {test.selected ? 'deselect' : 'select'}
                </div>
              </div>
            </div>
          ))}
        </div>

        {tests.length === 0 && (
          <div className="text-center py-8 text-gray-500">
            <i className="fas fa-flask text-2xl mb-2"></i>
            <p>No tests found in this collection</p>
          </div>
        )}

        <Separator className="my-6" />

        {/* Run Configuration */}
        <div className="space-y-4">
          <h4 className="font-medium text-gray-900">Run Configuration</h4>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Iterations
              </label>
              <select className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm">
                <option value="1">1 iteration</option>
                <option value="3">3 iterations</option>
                <option value="5">5 iterations</option>
                <option value="10">10 iterations</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Delay between requests
              </label>
              <select className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm">
                <option value="0">No delay</option>
                <option value="100">100ms</option>
                <option value="500">500ms</option>
                <option value="1000">1 second</option>
              </select>
            </div>
          </div>
        </div>

        <Separator className="my-6" />

        {/* Run Button */}
        <div className="flex justify-center">
          <Button
            onClick={() => onRunTests({
              iterations: 1,
              delay: 0,
              selectedTests: tests.map((_, index) => index).filter(index => tests[index].selected)
            })}
            disabled={selectedCount === 0}
            className="w-64 h-12 text-lg font-semibold bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white border-0 shadow-lg hover:shadow-xl transition-all duration-200 transform hover:scale-105"
            data-testid="button-run-tests"
          >
            <i className="fas fa-play mr-3"></i>
            Run {selectedCount} Test{selectedCount !== 1 ? 's' : ''}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}