# 22. Complete Feature Migration Example

## 22.1 Source Project

```text
Express.js
TypeScript
Prisma
PostgreSQL
```

Feature: Students

```text
src/
  routes/
    student.routes.ts
  controllers/
    student.controller.ts
  services/
    student.service.ts
  repositories/
    student.repository.ts
  models/
    student.ts
```

## 22.2 Source Behavior

Create Student:

- Receive HTTP request.
- Validate input.
- Check whether email already exists.
- Create student record.
- Return created student.
- Return conflict response if email exists.

## 22.3 Discovery Result

```text
Feature: Students

Detected Components:
- Student Router
- Student Controller
- Student Service
- Student Repository
- Student Model

Business Rules:
- Email must be unique.
- Student name is required.

Database:
- PostgreSQL
- Students table
```

## 22.4 Canonical Representation

```text
Feature: Students

Use Case:
CreateStudent

Inputs:
- Name
- Email

Business Rules:
- Name is required.
- Email must be unique.

Persistence:
- Create Student Record

API:
- POST /students

Expected Outcomes:
- 201 Created
- 409 Conflict
- Validation Error
```

## 22.5 Target Configuration

```text
Framework: ASP.NET Core
Language: C#
Architecture: Clean Architecture
Database: PostgreSQL
ORM: Entity Framework Core
```

## 22.6 Rule Matching

```text
Express Router -> ASP.NET Core Routing
Express Controller -> ASP.NET Core Controller
Service -> Application Service
Repository -> Repository Implementation
Prisma Model -> EF Core Entity Configuration
Zod Validation -> FluentValidation
```

The engine checks governance, compatibility, dependencies, and conflicts.

## 22.7 Target Generation

```text
src/
  School.Api/
    Controllers/
      StudentsController.cs

  School.Application/
    Students/
      CreateStudent/
        CreateStudentCommand.cs
        CreateStudentHandler.cs

  School.Domain/
    Students/
      Student.cs

  School.Infrastructure/
    Persistence/
      StudentConfiguration.cs
    Repositories/
      StudentRepository.cs
```

This structure is illustrative and depends on target architecture configuration.

## 22.8 Validation

Verify:

- POST /students exists.
- Request contract is preserved.
- Required-field validation is equivalent.
- Email uniqueness behavior is preserved.
- Duplicate email returns expected conflict response.
- PostgreSQL schema remains compatible.
- Target project compiles.
- Relevant tests pass.

## 22.9 User Review

```text
Feature: Students

Transformation: Completed
Compilation: Passed
API Contract: Passed
Database Compatibility: Passed
Business Behavior: Passed for tested scenarios
Unresolved Issues: None

Status: Waiting for Approval
```

After approval, create a checkpoint and proceed to the next feature.
