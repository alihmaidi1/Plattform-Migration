# 12. Database and Data Preservation

## 12.1 MVP Policy

Preserve the existing database engine, schema, and data.

Example:

```text
Source:
Express + TypeScript + Prisma + PostgreSQL

Target:
ASP.NET Core + C# + EF Core + PostgreSQL
```

The ORM may change, but the database engine and existing schema remain unchanged unless the developer explicitly approves a deviation.

## 12.2 Database Analysis

Identify tables, columns, types, primary and foreign keys, relationships, constraints, indexes, defaults, nullability, sequences, triggers, and relevant views.

## 12.3 Database Mapping

```text
Prisma Model
|
v
Canonical Data Model
|
v
EF Core Entity Configuration
|
v
Existing Database Schema
```

Distinguish ORM model generation from database schema modification. Generating EF Core mappings must not automatically execute migrations against the existing database.

## 12.4 Database Safety

- No destructive schema operations without approval.
- No automatic data deletion.
- No silent type or nullability changes.
- No unapproved key or relationship changes.
- No automatic database engine replacement.

Incompatibilities must be reported and resolved explicitly.
