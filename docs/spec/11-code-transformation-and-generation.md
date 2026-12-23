# 11. Code Transformation and Generation

## 11.1 Transformation Philosophy

Do not rely on simple text replacement as the primary transformation mechanism. Use language-aware parsing and structured representations.

## 11.2 AST-Based Transformation

AST providers should parse source code, locate declarations and references, understand expressions and dependencies, modify syntax trees, and produce target structures.

Each language should have a suitable parser/provider.

## 11.3 Template Engine

Use templates for repetitive structures:

- Controllers.
- Services.
- DTOs.
- Dependency registration.
- Validators.
- Repository implementations.
- Configuration files.

Templates must be configurable and compatible with the selected target architecture.

## 11.4 Code Generator

The Code Generator coordinates target structure, generated files, naming, namespaces, formatting, dependency registration, configuration, and target references.

It must maintain traceability between generated files and Canonical Model elements.

## 11.5 Generated Code Requirements

- Compile whenever the relevant transformation is supported.
- Follow the target architecture and framework.
- Preserve required contracts.
- Do not silently overwrite unrelated user code.
- Track generated and modified files.
- Support deterministic regeneration where possible.
