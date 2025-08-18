# TestFlow - Automated Testing System

## Overview

TestFlow is a dual-interface automated testing platform designed to streamline testing workflows for financial applications. The system enables administrators to configure testing projects with zero-code setup while allowing end-users to execute tests with a single click. It supports multiple testing tools including Postman (Newman), Playwright, and Selenium, providing comprehensive test execution and reporting capabilities.

The application serves as a bridge between technical test configuration and business user execution, making automated testing accessible to non-technical stakeholders while maintaining the flexibility needed for complex testing scenarios.

## User Preferences

Preferred communication style: Simple, everyday language.

## Recent Changes (August 18, 2025)

✓ Added History button under Projects section in UserDashboard
✓ Redesigned Enter button with right middle positioning and elegant design
✓ Implemented Postman-like API detail view with click-to-expand functionality
✓ Added Environment button after Postman tag in upper right area
✓ Created dual view modes: Developer Mode (technical details) vs Business Mode (simplified PM test results)
✓ Enhanced overall design with modern UI components and better visual hierarchy
✓ Added comprehensive API detail dialogs with tabs for Request, Response, Headers, Tests, and Timeline
✓ Implemented view mode selector allowing users to switch between technical and business views
✓ Added business-friendly test result summaries focusing on PM test outcomes
✓ Fixed Select All/Deselect All functionality - now properly manages test selection state
✓ Replaced dummy test data with real execution results from API responses
✓ Reduced test selection box sizes for better UI compactness
✓ Created comprehensive EnvironmentDialog showing real project configuration data
✓ Fixed test execution to only run selected tests (not all tests)
✓ Added toast notifications for test execution status
✓ Fixed critical application crash - corrected data structure path from results to results.tests
✓ Real test execution data now displays properly (60+ tests showing authentic TeleCash API data)
✓ Fixed live test statistics display - now shows real-time test counts during execution
✓ Enhanced test result visualization with proper live/completed data switching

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