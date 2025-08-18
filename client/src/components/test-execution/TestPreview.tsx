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

  const selectedCount = testItems.filter(item => item.selected).length;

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
              {selectedCount} of {testItems.length} tests selected
            </span>
            <div className="flex space-x-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => testItems.forEach((_, index) => onToggleTest(index))}
              >
                Select All
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => testItems.forEach((_, index) => onToggleTest(index))}
              >
                Deselect All
              </Button>
            </div>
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
                {collection?.info?.description || `${testingTool} collection with ${testItems.length} tests`}
              </p>
            </div>
          </div>
        </div>

        {/* Test List */}
        <div className="space-y-3 max-h-96 overflow-y-auto">
          {testItems.map((test, index) => (
            <div
              key={index}
              className={`border rounded-lg p-4 transition-all cursor-pointer ${
                test.selected 
                  ? 'border-blue-200 bg-blue-50' 
                  : 'border-gray-200 bg-gray-50 opacity-60'
              }`}
              onClick={() => onToggleTest(index)}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3 flex-1">
                  <div className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      checked={test.selected}
                      onChange={() => onToggleTest(index)}
                      className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                    />
                    <span className="text-lg font-bold text-gray-600">{index + 1}</span>
                  </div>
                  
                  <div className="flex items-center space-x-3">
                    <span className={`px-2 py-1 rounded text-xs font-mono font-bold border ${getMethodColor(test.method)}`}>
                      {test.method.toUpperCase()}
                    </span>
                    
                    <div className="flex-1">
                      <div className="font-medium text-gray-900">{test.name}</div>
                      {test.folder && (
                        <div className="text-xs text-gray-500 flex items-center space-x-1">
                          <i className="fas fa-folder"></i>
                          <span>{test.folder}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                
                {test.url && (
                  <div className="text-xs text-gray-600 font-mono bg-gray-100 px-2 py-1 rounded max-w-sm truncate">
                    {test.url}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        {testItems.length === 0 && (
          <div className="text-center py-8 text-gray-500">
            <i className="fas fa-file-alt text-4xl mb-4"></i>
            <p>No tests found in collection</p>
            <p className="text-sm">Make sure your collection file contains valid test requests</p>
          </div>
        )}

        {/* Run Configuration */}
        {testItems.length > 0 && (
          <>
            <Separator className="my-6" />
            <div className="space-y-4">
              <h4 className="font-semibold text-gray-900">Run Configuration</h4>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Iterations
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    defaultValue="1"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <p className="text-xs text-gray-500 mt-1">Number of times to run the collection</p>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Delay (ms)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="5000"
                    defaultValue="0"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <p className="text-xs text-gray-500 mt-1">Delay between requests</p>
                </div>
              </div>

              {/* Enhanced Enter Button - Right Middle Position */}
              <div className="relative mt-6">
                <div className="flex justify-end">
                  <div className="bg-white rounded-2xl shadow-2xl border-2 border-blue-100 p-3">
                    <Button
                      onClick={() => onRunTests({
                        iterations: 1,
                        delay: 0,
                        selectedTests: testItems.map((_, index) => index).filter(index => testItems[index].selected)
                      })}
                      disabled={selectedCount === 0}
                      className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white px-8 py-4 rounded-xl text-lg font-semibold shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105 min-w-[150px]"
                      size="lg"
                      data-testid="button-enter-tests"
                    >
                      <div className="flex items-center space-x-3">
                        <div className="bg-white/20 rounded-full p-2">
                          <i className="fas fa-play text-lg"></i>
                        </div>
                        <div className="text-left">
                          <div className="font-bold">Enter</div>
                          <div className="text-xs opacity-90">
                            {selectedCount} test{selectedCount !== 1 ? 's' : ''}
                          </div>
                        </div>
                      </div>
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}