# 6. Target Configuration

After Canonical Model approval, the developer defines the target environment.

## 6.1 MVP Target

- Framework: ASP.NET Core.
- Language: C#.

Future targets should be added through dedicated target providers.

## 6.2 Target Architecture Options

- Layered Architecture.
- Clean Architecture.
- Modular Monolith.
- Hexagonal Architecture.
- Custom Architecture.

The platform should support ready-made templates and, in a later extension, custom architecture definitions.

## 6.3 Target Architecture vs Mapping Rules

These are separate concepts:

- Target Architecture Configuration defines the desired organization of the target system.
- Mapping Rules define how source components are transformed into target components while respecting that architecture.

Example:

```text
Target:
Framework: ASP.NET Core
Architecture: Clean Architecture

Folders:
Domain
Application
Infrastructure
WebApi

Mapping:
Express Routes -> WebApi
Express Controllers -> WebApi
Business Services -> Application
Domain Models -> Domain
Repositories -> Infrastructure
Prisma Access -> EF Core
```

The mapping must preserve component responsibilities, not blindly copy folders.
