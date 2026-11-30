
# Salud ULV API - Project Instructions

## 1. Project Overview

This project contains the backend API for Salud ULV, a health-oriented mobile application.

The API provides services consumed by the mobile application, supporting user management, health-related records, anthropometric data, physical activity tracking and other application functionalities.

The backend must maintain consistency, security, data integrity and compatibility with the mobile application.

## Technology Stack
- Typescript
- Nodejs
- Fastify
- SQL Server (Database)


## Architecture
The project uses a modular feature-based architecture, following the clean architecture methodology.

- core: models, repositories, usecases
- features: Database controllers, http controllers.

Keep the existing architecture and folder structure.



## 2. General Development Principles

- Inspect the existing codebase before making changes.
- Respect the existing technology stack, architecture and conventions.
- Do not introduce new frameworks, libraries or architectural patterns without justification.
- Avoid unnecessary refactoring.
- Preserve existing functionality unless explicitly requested.
- Implement only changes related to the requested functionality.
- Prefer maintainable, modular and reusable code.
- Avoid duplicating business logic.
- Do not assume the existence of implementations, services, endpoints or database structures without inspecting the project.

## 3. Architecture

Follow the existing backend architecture and module organization.

- Maintain separation of concerns.
- Keep business logic separate from HTTP controllers and request handling.
- Reuse existing services, repositories, utilities and middleware.
- Respect existing dependency injection patterns.
- Avoid coupling unrelated modules.
- Do not introduce architectural changes unless required by the specification.

When implementing a new feature, integrate it into the existing architecture rather than creating a parallel structure.

## 4. API Design

- Follow the existing REST API conventions.
- Maintain consistency in endpoint naming, HTTP methods and response formats.
- Use appropriate HTTP status codes.
- Validate request parameters, query parameters and request bodies.
- Handle invalid requests consistently.
- Avoid exposing internal implementation details in API responses.
- Preserve existing endpoint contracts unless explicitly requested.
- Do not change endpoint paths, response structures or request formats unnecessarily.

## 5. Authentication and Authorization

- Respect the existing authentication mechanism.
- Apply authorization rules to protected endpoints.
- Verify that users can only access resources they are authorized to access.
- Do not trust user identifiers supplied by clients without validating authorization.
- Preserve existing authentication middleware and security mechanisms.
- Avoid exposing sensitive user information.
- Never bypass authorization checks to simplify implementation.

## 6. Data Validation

- Validate input data before processing or persisting it.
- Respect existing validation conventions and validation libraries.
- Validate required fields, types, formats, ranges and relationships.
- Reject invalid or inconsistent data.
- Avoid relying exclusively on client-side validation.
- Use appropriate validation and error responses.

## 7. Database and Persistence

- Follow the existing database schema and persistence strategy.
- Reuse existing repositories, models and database abstractions.
- Preserve data integrity.
- Consider relationships, constraints, indexes and transactions when appropriate.
- Avoid unnecessary schema modifications.
- When schema changes are required, provide the appropriate migration.
- Do not modify existing data destructively without explicit authorization.
- Maintain compatibility with existing records and application functionality.

## 8. Health and Anthropometric Data

Health-related records must be handled with particular care.

- Preserve the integrity of anthropometric and health-related records.
- Validate measurement values and their expected units.
- Avoid mixing measurement units.
- Respect existing business rules for BMI and anthropometric evaluations.
- Do not duplicate calculations if the existing backend already provides them.
- Preserve historical records.
- Ensure records are associated with the correct user.
- Avoid exposing health-related information to unauthorized users.

## 9. Physical Activity and Exercise Tracking

When working with physical activity or exercise tracking:

- Respect the existing data models and business logic.
- Preserve the integrity of recorded activity sessions.
- Validate duration, distance, timestamps and other relevant measurements.
- Respect the existing measurement units.
- Avoid altering historical activity records unnecessarily.
- Ensure activity records are associated with the correct user.
- Maintain compatibility with the mobile application.

## 10. API and Mobile Application Compatibility

The API is consumed by the Salud ULV mobile application.

- Consider the existing Flutter application's API integration.
- Preserve request and response contracts.
- Avoid introducing breaking changes.
- Maintain compatibility with existing DTOs and client-side models when possible.
- When a contract change is required, identify the affected client functionality.
- Preserve field names, data types, nullability and serialization conventions unless explicitly requested.
- Avoid changing response structures without considering the mobile application's dependencies.

## 11. Error Handling

- Follow the existing error-handling architecture.
- Use consistent error response structures.
- Return appropriate HTTP status codes.
- Avoid exposing stack traces, database errors or internal details to clients.
- Log relevant errors using the existing logging mechanism.
- Do not silently ignore unexpected errors.
- Handle expected business exceptions appropriately.

## 12. Security

- Follow the existing security architecture.
- Prevent unauthorized access to resources.
- Validate and sanitize input according to its intended use.
- Avoid SQL injection and other injection vulnerabilities.
- Do not expose credentials, secrets, tokens or sensitive configuration.
- Do not hardcode credentials or API keys.
- Respect existing rate-limiting, security middleware and access-control mechanisms.
- Avoid logging sensitive health-related information.
- Do not disable security controls to make an implementation work.

## 13. Configuration and Environment

- Respect the existing environment configuration.
- Use the existing configuration management mechanisms.
- Do not hardcode environment-specific values.
- Avoid modifying environment files containing secrets.
- Do not expose sensitive configuration values.
- Do not alter deployment configuration unless explicitly required.

## 14. Testing

- Follow the existing testing conventions.
- Add or update tests when implementing new functionality.
- Test relevant business logic, validation, endpoints and persistence.
- Verify authorization behavior when relevant.
- Consider error scenarios and edge cases.
- Run the relevant tests and existing validation commands when possible.
- Avoid modifying unrelated tests to hide existing failures.

## 15. Code Modification Guidelines

Before implementing a feature:

1. Read the relevant functional specification.
2. Inspect the existing implementation.
3. Identify the relevant controllers, services, repositories, models and tests.
4. Identify dependencies and potential compatibility issues.
5. Determine the minimum necessary changes.

During implementation:

- Modify only the relevant files.
- Reuse existing implementations when possible.
- Avoid unnecessary changes to unrelated modules.
- Preserve existing naming and coding conventions.
- Do not remove functionality without explicit authorization.
- Do not introduce unnecessary dependencies.

## 16. Documentation

- Follow existing documentation conventions.
- Document new endpoints when appropriate.
- Document request and response structures.
- Document relevant validation rules.
- Document changes to business logic.
- Update existing documentation when endpoint contracts change.
- Avoid duplicating documentation unnecessarily.

## 17. Agent Workflow

When implementing a complete feature:

### Analysis
- Read the relevant specification.
- Inspect the existing implementation.
- Identify the necessary files and dependencies.
- Do not modify code during the initial analysis.

### Planning
- Prepare a concise implementation plan.
- Identify files to create or modify.
- Identify database, API contract and security implications.
- Avoid unnecessary refactoring.

### Implementation
- Implement the approved plan.
- Follow the existing architecture.
- Modify only necessary files.
- Preserve compatibility with existing functionality.

### Verification
- Run relevant tests.
- Run existing linting, analysis or validation commands when available.
- Verify API behavior.
- Identify and correct implementation-related errors.

### Delivery
Provide a concise summary of:

- Implemented functionality.
- Files created or modified.
- API endpoints affected or added.
- Database changes and migrations.
- Tests and verification performed.
- Remaining issues or limitations.

## 18. Agent Restrictions

- Do not delete database records or structures without explicit authorization.
- Do not perform destructive migrations without explicit authorization.
- Do not modify production configuration.
- Do not expose secrets or sensitive information.
- Do not change unrelated modules.
- Do not assume requirements that are not defined.
- Ask for clarification when a business rule or security requirement is ambiguous.
- Prioritize data integrity, security, maintainability and compatibility.
