import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function Landing() {
  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero Section */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="text-center">
            <div className="flex justify-center mb-6">
              <div className="w-16 h-16 bg-primary rounded-lg flex items-center justify-center">
                <i className="fas fa-flask text-white text-2xl"></i>
              </div>
            </div>
            <h1 className="text-4xl font-bold text-gray-900 mb-4">
              TestFlow
            </h1>
            <p className="text-xl text-gray-600 mb-8 max-w-2xl mx-auto">
              Automated Testing System with Zero-Code Configuration
            </p>
            <p className="text-lg text-gray-500 mb-12 max-w-3xl mx-auto">
              Streamline your testing workflow with our dual-interface platform. 
              Admins configure projects effortlessly, while users execute tests with a single click.
            </p>
            
            <div className="space-y-4">
              <Button
                size="lg"
                className="bg-primary hover:bg-blue-600 text-white px-8 py-3 rounded-lg"
                onClick={() => window.location.href = '/api/login'}
                data-testid="button-login"
              >
                <i className="fas fa-sign-in-alt mr-2"></i>
                Sign In to Get Started
              </Button>
              
              {/* Development Test Login */}
              {import.meta.env.DEV && (
                <div className="text-center space-y-2">
                  <div className="text-sm text-gray-500 mb-2">Development Test Accounts:</div>
                  <div className="flex justify-center space-x-4">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={async () => {
                        try {
                          const response = await fetch('/api/auth/test-admin', {
                            method: 'POST',
                            credentials: 'include',
                          });
                          if (response.ok) {
                            window.location.reload();
                          }
                        } catch (error) {
                          console.error('Test login failed:', error);
                        }
                      }}
                      data-testid="button-test-admin"
                    >
                      <i className="fas fa-cog mr-2"></i>
                      Login as Admin
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={async () => {
                        try {
                          const response = await fetch('/api/auth/test-user', {
                            method: 'POST',
                            credentials: 'include',
                          });
                          if (response.ok) {
                            window.location.reload();
                          }
                        } catch (error) {
                          console.error('Test login failed:', error);
                        }
                      }}
                      data-testid="button-test-user"
                    >
                      <i className="fas fa-user mr-2"></i>
                      Login as User
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Features Section */}
      <div className="py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">
              Powerful Testing Automation
            </h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">
              Support for multiple testing tools with comprehensive project management
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {/* Admin Portal */}
            <Card className="border border-gray-200 shadow-sm">
              <CardHeader>
                <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-4">
                  <i className="fas fa-cog text-primary text-xl"></i>
                </div>
                <CardTitle className="text-xl text-gray-900">Admin Portal</CardTitle>
                <CardDescription>
                  Complete project configuration and user management
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm text-gray-600">
                  <li className="flex items-center">
                    <i className="fas fa-check text-success mr-2"></i>
                    Zero-code project setup
                  </li>
                  <li className="flex items-center">
                    <i className="fas fa-check text-success mr-2"></i>
                    File upload with drag & drop
                  </li>
                  <li className="flex items-center">
                    <i className="fas fa-check text-success mr-2"></i>
                    User assignment & permissions
                  </li>
                  <li className="flex items-center">
                    <i className="fas fa-check text-success mr-2"></i>
                    Real-time monitoring
                  </li>
                </ul>
              </CardContent>
            </Card>

            {/* Testing Tools */}
            <Card className="border border-gray-200 shadow-sm">
              <CardHeader>
                <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center mb-4">
                  <i className="fas fa-tools text-success text-xl"></i>
                </div>
                <CardTitle className="text-xl text-gray-900">Multiple Testing Tools</CardTitle>
                <CardDescription>
                  Support for popular automation frameworks
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm text-gray-600">
                  <li className="flex items-center">
                    <i className="fas fa-paper-plane text-orange-500 mr-2"></i>
                    Postman (Newman) API Testing
                  </li>
                  <li className="flex items-center">
                    <i className="fas fa-play text-blue-600 mr-2"></i>
                    Playwright Browser Testing
                  </li>
                  <li className="flex items-center">
                    <i className="fas fa-robot text-green-600 mr-2"></i>
                    Selenium Web Automation
                  </li>
                  <li className="flex items-center">
                    <i className="fas fa-check text-success mr-2"></i>
                    Dynamic tool selection
                  </li>
                </ul>
              </CardContent>
            </Card>

            {/* User Experience */}
            <Card className="border border-gray-200 shadow-sm">
              <CardHeader>
                <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center mb-4">
                  <i className="fas fa-mobile-alt text-purple-600 text-xl"></i>
                </div>
                <CardTitle className="text-xl text-gray-900">User-Friendly Interface</CardTitle>
                <CardDescription>
                  Simple test execution for end users
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm text-gray-600">
                  <li className="flex items-center">
                    <i className="fas fa-check text-success mr-2"></i>
                    One-click test execution
                  </li>
                  <li className="flex items-center">
                    <i className="fas fa-check text-success mr-2"></i>
                    Real-time progress tracking
                  </li>
                  <li className="flex items-center">
                    <i className="fas fa-check text-success mr-2"></i>
                    Detailed results display
                  </li>
                  <li className="flex items-center">
                    <i className="fas fa-check text-success mr-2"></i>
                    Mobile-responsive design
                  </li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* CTA Section */}
      <div className="bg-primary">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center">
          <h2 className="text-3xl font-bold text-white mb-4">
            Ready to Streamline Your Testing?
          </h2>
          <p className="text-xl text-blue-100 mb-8 max-w-2xl mx-auto">
            Join teams that have automated their testing workflows with TestFlow
          </p>
          
          <Button
            size="lg"
            variant="secondary"
            className="bg-white hover:bg-gray-100 text-primary px-8 py-3 rounded-lg"
            onClick={() => window.location.href = '/api/login'}
            data-testid="button-cta-login"
          >
            <i className="fas fa-rocket mr-2"></i>
            Get Started Now
          </Button>
        </div>
      </div>

      {/* Footer */}
      <div className="bg-white border-t border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center text-sm text-gray-500">
            <p>Automated Testing System - Built for Modern Development Teams</p>
          </div>
        </div>
      </div>
    </div>
  );
}
