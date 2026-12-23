# 13. Validation and Testing Engine

## 13.1 Objective

Establish whether the generated target system preserves expected behavior. Compilation alone is insufficient.

## 13.2 Validation Layers

### A. Structural Validation

Required files, target architecture, generated components, dependency registration, and references.

### B. Compilation Validation

Build success, type resolution, dependency availability, and syntax validity.

### C. Static Analysis

Code quality, common errors, dependency issues, nullability risks, and unsupported constructs.

### D. API Contract Validation

Routes, HTTP methods, request/response structures, status codes, authentication, authorization, and headers.

### E. Database Validation

Schema compatibility, entity mappings, relationships, type compatibility, constraints, and data preservation assumptions.

### F. Behavior Validation

Business rules, execution order, calculations, state changes, side effects, error behavior, and transaction behavior.

### G. Integration Validation

External services, messaging, file storage, background jobs, caching, and authentication providers.

## 13.3 Differential Testing

Where possible, run equivalent scenarios against source and target systems and compare observable results.

Example:

```text
Input:
POST /students

Request:
{
"name": "Test Student",
"email": "test@example.com"
}

Source Result: 201 Created
Target Result: 201 Created

Comparison:
- Status Code: Match
- Response Structure: Match
- Business Outcome: Match
- Database Effect: Match
```

Account for non-deterministic values such as generated identifiers, timestamps, random values, external responses, and environment-specific data.

Distinguish expected differences from regressions.

## 13.4 Validation Result

Record test name/type, source and target results, status, differences, evidence, severity, and suggested resolution.

Outcomes:

- Passed
- Failed
- Partially Passed
- Not Testable
- Requires Human Review

Never claim full equivalence when important behavior remains untested.
