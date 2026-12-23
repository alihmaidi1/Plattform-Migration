# 16. Extensibility and Plugin Architecture

## 16.1 Objective

Add languages, frameworks, and migration paths through providers, adapters, rules, and templates rather than rewriting the core engine.

## 16.2 Provider Types

- Language Parser Provider.
- AST Provider.
- Source Framework Analyzer.
- Target Framework Provider.
- Database Provider.
- ORM Provider.
- Code Generator Provider.
- Validation Provider.
- Test Runner Provider.
- AI Provider.

## 16.3 Migration Adapter

A migration path declares supported source/target languages and frameworks, supported versions, required providers, default rule packages, target templates, and known limitations.

Example:

```text
Migration Adapter:
Express TypeScript to ASP.NET Core

Source:
- TypeScript
- Express

Target:
- C#
- ASP.NET Core

Required:
- TypeScript Parser
- Express Analyzer
- C# Generator
- ASP.NET Core Provider
- Express-to-ASP.NET Rule Package
```

Core engine logic must remain independent of framework-specific behavior.
