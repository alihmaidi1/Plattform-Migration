# 4. Project Discovery & Understanding

The platform must understand the source project before migration begins.

## 4.1 Discovery Objectives

Identify:

- Programming languages, frameworks, and versions.
- Project structure and entry points.
- Architectural layers, modules, and features.
- Controllers, routes, services, repositories, models, functions, and classes.
- Dependencies and packages.
- Database technologies and schemas.
- API endpoints and contracts.
- Middleware, authentication, and authorization.
- External integrations and configuration.
- Environment variables, logging, and error handling.
- Background jobs, file storage, caching, events, and messaging.
- Existing tests.

## 4.2 Discovery Stages

### Stage A — High-Level Project Overview

Produce:

- Project name.
- Languages and frameworks.
- Framework versions.
- Main entry points.
- Folder structure.
- Dependency list.
- Database information.
- Detected architectural layers.
- Major modules and external services.

Example:

```text
Project: SchoolManagement
Language: TypeScript
Framework: Express.js
Architecture: Layered Architecture (Detected)
Database: PostgreSQL
ORM: Prisma

Detected Layers:
- Routes
- Controllers
- Services
- Repositories
- Models
- Middleware

Detected Features:
- Authentication
- Students
- Teachers
- Courses
- Attendance
- Payments
```

### Stage B — Deep Project Analysis

Example:

```text
Feature: Students

Routes:
- GET /students
- GET /students/:id
- POST /students
- PUT /students/:id
- DELETE /students/:id

Controllers:
- StudentController
Services:
- StudentService
Repositories:
- StudentRepository
Models:
- Student
- StudentAddress

Dependencies:
- Prisma
- Zod
- Express Validator

Business Operations:
- Create Student
- Update Student
- Retrieve Student
- Delete Student
```

The system must identify relationships between these components.

### Stage C — Dependency and Data Flow Analysis

Example:

```mermaid
flowchart TD
    A[HTTP Request] --> B[Express Router]
    B --> C[Authentication Middleware]
    C --> D[Validation Middleware]
    D --> E[Student Controller]
    E --> F[Student Service]
    F --> G[Student Repository]
    G --> H[Prisma ORM]
    H --> I[PostgreSQL]
    F --> J[Business Rules]
    E --> K[HTTP Response]
```

Record dependency and execution relationships, not just file locations.

## 4.3 Analysis Evidence and Confidence

Every important finding should include:

- Source file and symbol/line reference when available.
- Detection method.
- Supporting evidence.
- Confidence.
- Analysis status.

Statuses:

- Confirmed: directly verified from source code or configuration.
- Inferred: derived from multiple pieces of evidence.
- Unresolved: insufficient evidence to determine behavior.

Example:

```json
{
  "component": "StudentService",
  "type": "service",
  "status": "confirmed",
  "evidence": [
    {
      "file": "src/services/student.service.ts",
      "symbol": "StudentService"
    }
  ]
}
```

An uncertain inference must never silently become a confirmed fact.

## 4.4 User Review

Present the project overview, architecture, modules, dependency graph, APIs, database, unresolved issues, and confidence indicators.

The developer can confirm, correct, add, or reject findings and resolve uncertainty. Migration must not proceed until the developer approves the project understanding.
