# TestFlow - Automated Testing System

## Overview

TestFlow is a dual-interface automated testing platform designed to streamline testing workflows for financial applications. The system enables administrators to configure testing projects with zero-code setup while allowing end-users to execute tests with a single click. It supports multiple testing tools including Postman (Newman), Playwright, and Selenium, providing comprehensive test execution and reporting capabilities.

The application serves as a bridge between technical test configuration and business user execution, making automated testing accessible to non-technical stakeholders while maintaining the flexibility needed for complex testing scenarios.

## User Preferences

Preferred communication style: Simple, everyday language.

## Recent Changes (August 19, 2025)

### Core Architecture Redesign
✓ Complete system redesign to SimpleTestExecution interface with single "Run Tests" button
✓ Removed complex dual-interface system in favor of streamlined test execution
✓ Implemented direct HTML report display within the application interface

### Critical Bug Fixes  
✓ Resolved Newman htmlextra reporter unhandled rejection crashes
✓ Fixed Newman configuration issues causing 'dashboard' file not found errors
✓ Eliminated application instability from failed Newman reporter initialization
✓ Corrected frontend API parameter ordering in queryClient.ts
✓ Fixed TypeScript compilation errors in SimpleTestExecution component

### Newman Test Execution Improvements
✓ Replaced problematic htmlextra reporter with custom HTML report generation
✓ Optimized Newman timeout settings (5 minutes for large collections, 10s per request)
✓ Added proper error handling and timeout configuration for 132-test collections
✓ Implemented custom HTML report template with interactive test result expansion
✓ Successfully processes TeleCash API test collections with 131/132 pass rate

### Frontend Enhancements
✓ Created SimpleTestExecution.tsx component with clean, minimal interface
✓ Added real-time execution status monitoring with automatic refresh
✓ Implemented HTML report rendering directly in browser interface with proper scrolling
✓ Added loading states and progress indicators for test execution
✓ Fixed authentication type issues and added proper error handling
✓ Implemented intelligent cached results display - results only show after user runs tests
✓ Added execution timestamp display to distinguish cached vs fresh results  
✓ Fixed JavaScript toggleTest function for interactive Newman report elements
✓ Created advanced animated loading states with dual spinners and progress indicators
✓ Made all Newman report tabs fully functional (Total Requests, Failed Tests, Skipped Tests)
✓ Implemented comprehensive responsive design for all screen sizes
✓ Fixed core execution issue - now uses actual TeleCash collection file with 132 real tests
✓ Added run configuration display (Iterations: 1, Timeout: 0ms) as requested
✓ Successfully executes real TeleCash API tests instead of empty configurations

## System Architecture

### Frontend Architecture
- **Framework**: React with TypeScript using Vite as the build tool
- **UI Library**: Shadcn/ui components built on Radix UI primitives
- **Styling**: Tailwind CSS with CSS custom properties for theming
- **State Management**: TanStack React Query for server state management
- **Routing**: Wouter for lightweight client-side routing
- **Form Handling**: React Hook Form with Zod validation
- **UI Enhancements**: Dual view modes (Developer/Business), Postman-like API detail views, redesigned Enter button with gradient styling, comprehensive test result visualization

### Backend Architecture
- **Runtime**: Node.js with Express.js framework
- **Language**: TypeScript with ES modules
- **Database ORM**: Drizzle ORM for type-safe database operations
- **Authentication**: OpenID Connect integration with Replit Auth
- **Session Management**: PostgreSQL-backed sessions using connect-pg-simple
- **File Handling**: Multer for multipart file uploads (JSON/ENV files)

### Data Storage
- **Primary Database**: PostgreSQL via Neon Database serverless
- **Schema Management**: Drizzle Kit for migrations and schema management
- **Connection Pooling**: Neon serverless connection pooling with WebSocket support
- **Session Storage**: Dedicated sessions table for user authentication state

### Authentication & Authorization
- **Authentication Method**: OpenID Connect with Replit as identity provider
- **Session Strategy**: Server-side sessions with PostgreSQL storage
- **Role-based Access**: Admin and user roles with different permission levels
- **Security**: HTTP-only cookies, CSRF protection, and secure session configuration

### Test Execution Engine
- **Test Runner Service**: Dedicated service for executing different testing tools
- **Supported Tools**: 
  - Postman collections via Newman CLI
  - Playwright for browser automation
  - Selenium for web testing
- **File Management**: Temporary file creation and cleanup for test artifacts
- **Result Processing**: Real-time test execution with structured result formatting

### API Design
- **RESTful Architecture**: Clear separation between admin and user endpoints
- **Admin Endpoints**: Project management, user administration, and system statistics
- **User Endpoints**: Project access, test execution, and result retrieval
- **File Upload**: Dedicated endpoints for configuration and environment file uploads
- **Error Handling**: Centralized error handling with appropriate HTTP status codes

### Project Management System
- **Project Configuration**: JSON-based test configurations with environment variables
- **User Assignment**: Many-to-many relationship between users and projects
- **Status Tracking**: Project lifecycle management (draft, active, inactive)
- **Test History**: Comprehensive execution logging with success/failure tracking

## External Dependencies

### Database Services
- **Neon Database**: Serverless PostgreSQL hosting with WebSocket support
- **Connection Management**: @neondatabase/serverless client library

### Authentication Services
- **Replit OIDC**: Primary authentication provider
- **OpenID Client**: Standards-compliant OIDC implementation

### Testing Tools Integration
- **Newman**: Command-line Postman collection runner for API testing
- **Playwright**: Browser automation framework for end-to-end testing  
- **Selenium**: Web application testing framework

### UI Component Libraries
- **Radix UI**: Unstyled, accessible UI primitives
- **Shadcn/ui**: Pre-built component library with consistent design
- **Tailwind CSS**: Utility-first CSS framework

### Development Tools
- **Vite**: Fast build tool and development server
- **ESBuild**: JavaScript bundler for production builds
- **TypeScript**: Static type checking and enhanced developer experience

### File Processing
- **Multer**: Multipart form data handling for file uploads
- **Node.js File System**: Native file operations for temporary file management

### Monitoring & Development
- **Replit Integration**: Development environment integration with cartographer and error overlay plugins