import { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";

interface AdminLayoutProps {
  children: ReactNode;
}

export default function AdminLayout({ children }: AdminLayoutProps) {
  const [location] = useLocation();
  const { user } = useAuth();

  const navigation = [
    {
      name: 'Dashboard',
      href: '/',
      icon: 'fas fa-home',
      current: location === '/'
    },
    {
      name: 'Projects',
      href: '#',
      icon: 'fas fa-project-diagram',
      current: false
    },
    {
      name: 'Users',
      href: '#',
      icon: 'fas fa-users',
      current: false
    },
    {
      name: 'Analytics',
      href: '#',
      icon: 'fas fa-chart-bar',
      current: false
    },
    {
      name: 'Settings',
      href: '#',
      icon: 'fas fa-cog',
      current: false
    },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Sidebar */}
      <div className="fixed inset-y-0 left-0 z-50 w-64 bg-white shadow-lg border-r border-gray-200">
        <div className="flex flex-col h-full">
          {/* Logo Header */}
          <div className="flex items-center justify-center h-16 px-4 border-b border-gray-200">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                <i className="fas fa-flask text-white text-sm"></i>
              </div>
              <span className="text-xl font-bold text-gray-900" data-testid="text-app-title">
                TestFlow
              </span>
            </div>
          </div>

          {/* Navigation Menu */}
          <nav className="flex-1 px-4 py-6 space-y-2">
            {navigation.map((item) => (
              <Link
                key={item.name}
                href={item.href}
                className={`flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                  item.current
                    ? 'text-white bg-primary'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
                data-testid={`nav-${item.name.toLowerCase()}`}
              >
                <i className={`${item.icon} w-5 mr-3`}></i>
                {item.name}
              </Link>
            ))}
          </nav>

          {/* User Profile */}
          <div className="px-4 py-4 border-t border-gray-200">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-gray-300 rounded-full flex items-center justify-center">
                <i className="fas fa-user text-gray-600 text-sm"></i>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate" data-testid="text-user-name">
                  {user?.firstName && user?.lastName 
                    ? `${user.firstName} ${user.lastName}`
                    : user?.email || 'Admin User'
                  }
                </p>
                <p className="text-xs text-gray-500 truncate" data-testid="text-user-email">
                  {user?.email || 'admin@company.com'}
                </p>
              </div>
              <button 
                className="text-gray-400 hover:text-gray-600"
                onClick={() => window.location.href = '/api/logout'}
                data-testid="button-logout"
              >
                <i className="fas fa-sign-out-alt"></i>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="ml-64">
        {children}
      </div>
    </div>
  );
}
