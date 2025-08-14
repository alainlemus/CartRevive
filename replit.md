# Overview

CartRevive is a Shopify cart abandonment recovery application built with modern web technologies. The application helps e-commerce store owners track abandoned shopping carts, send automated recovery emails, and monitor conversion metrics. It features a dashboard for analytics, user authentication with Stripe integration for subscriptions, and a comprehensive cart management system.

# User Preferences

Preferred communication style: Simple, everyday language.
Language: Spanish (Español)

# System Architecture

## Frontend Architecture
The client-side application is built with React and TypeScript, using a component-based architecture. The UI is constructed with shadcn/ui components built on top of Radix UI primitives, providing a consistent and accessible design system. The application uses Wouter for client-side routing and TanStack Query for state management and API interactions. Styling is handled through Tailwind CSS with a custom design system featuring CSS variables for theming.

## Backend Architecture
The server is built with Express.js and TypeScript, following a RESTful API pattern. The application uses session-based authentication with Passport.js and bcrypt for password hashing. The server implements middleware for request logging, error handling, and session management. The architecture separates concerns with dedicated modules for database operations, route handling, and storage abstraction.

## Database Design
The application uses Drizzle ORM with PostgreSQL, implementing a relational schema with four main entities:
- Users table for authentication and Stripe customer information
- Shopify stores table for connecting user accounts to their stores
- Abandoned carts table for tracking cart data and recovery status
- Recovery emails table for monitoring email campaign performance

The schema includes foreign key relationships, proper indexing, and timestamp tracking for all entities.

## Authentication & Authorization
User authentication is handled through Passport.js with local strategy, using email/password credentials. Sessions are managed with express-session and stored server-side. The system includes user registration, login, and logout functionality with proper password hashing using bcrypt.

## Payment Processing
Stripe integration handles subscription management with separate public and secret keys for frontend and backend operations. The system tracks customer IDs, subscription IDs, and subscription status for each user. Payment processing uses Stripe's secure payment methods with proper error handling and webhook support.

## Development Environment
The project uses Vite for fast development builds and hot module replacement. The build process includes TypeScript compilation, React JSX transformation, and asset bundling. Development features include error overlays, runtime error handling, and integration with Replit's development environment.

# External Dependencies

## Payment Services
- **Stripe**: Payment processing and subscription management (v7.8.0 client, v2023-10-16 API)

## Database & ORM
- **Neon Database**: PostgreSQL hosting with serverless connection pooling
- **Drizzle ORM**: Type-safe database queries and schema management

## UI Framework
- **Radix UI**: Accessible component primitives for forms, dialogs, and interactive elements
- **shadcn/ui**: Pre-built component library with consistent design patterns
- **Tailwind CSS**: Utility-first CSS framework for styling

## State Management
- **TanStack Query**: Server state management, caching, and API synchronization
- **React Hook Form**: Form state management with validation

## Authentication
- **Passport.js**: Authentication middleware with local strategy
- **bcrypt**: Password hashing and verification

## Development Tools
- **Vite**: Build tool and development server
- **TypeScript**: Type safety and enhanced development experience
- **ESBuild**: Fast JavaScript bundling for production builds