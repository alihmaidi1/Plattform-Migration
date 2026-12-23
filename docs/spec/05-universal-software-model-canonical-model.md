# 5. Universal Software Model (Canonical Model)

## 5.1 Definition

The Canonical Model is the central technology-independent representation of the software system. It describes what the system does, how components relate, how data moves, and what behavior must be preserved.

It is not a direct copy of the source framework architecture.

## 5.2 Separation of Models

- Source Model: actual technical structure of the source project (e.g. Express Router, TypeScript Interface, Prisma Model).
- Canonical Model: framework-independent concepts (e.g. API Operation, Domain Entity, Business Use Case, Validation Rule).
- Target Model: representation in the target framework (e.g. ASP.NET Core Controller, C# Service, EF Core Mapping).
- Migration Plan Model: tasks, dependencies, tests, approvals, and migration statuses.

These models must remain separate.

## 5.3 Canonical Model Domains

### A. Domain Model

Entities, Value Objects, attributes, identifiers, relationships, domain constraints, and aggregates where applicable.

### B. Business Model

Business rules, use cases, operations, conditions, calculations, state transitions, workflows, and side effects.

### C. Data Model

Tables, columns, data types, keys, relationships, constraints, indexes, nullability, defaults, and persistence operations.

### D. Application Model

Application services, operations, commands, queries, orchestration, and application dependencies.

### E. API and Integration Model

Endpoints, HTTP methods, routes, request/response contracts, status codes, headers, authentication, authorization, and external integrations.

### F. Architecture Model

Components, layers, responsibilities, dependencies, interfaces, architectural constraints, and dependency direction.

### G. Behavior Model

Execution order, conditions, error behavior, transactions, async behavior, events, side effects, retry, timeout, and state changes.

### H. Evidence and Uncertainty Model

Source references, evidence, confidence, confirmed findings, inferred findings, and unresolved findings.

## 5.4 Canonical Model Example

```json
{
  "modelVersion": "1.0",
  "project": {
    "name": "SchoolManagement",
    "source": {
      "language": "typescript",
      "framework": "express"
    }
  },
  "features": [
    {
      "id": "students",
      "name": "Students",
      "components": [
        {
          "id": "create-student",
          "type": "use-case",
          "name": "CreateStudent"
        }
      ],
      "apiOperations": [
        {
          "id": "create-student-api",
          "method": "POST",
          "route": "/students",
          "request": "CreateStudentRequest",
          "response": "StudentResponse"
        }
      ],
      "businessRules": [
        {
          "id": "unique-student-email",
          "description": "Student email must be unique",
          "status": "confirmed"
        }
      ]
    }
  ]
}
```

This is illustrative, not the finalized production schema.

## 5.5 Canonical Model Requirements

- Framework independence.
- Multi-language support.
- Multiple architectural styles.
- Source traceability.
- Explicit uncertainty.
- Incremental updates.
- Versioning and serialization.
- Schema validation.
- Extensibility without breaking old migration records.
