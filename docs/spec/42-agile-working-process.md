# 42. Agile Working Process

## 42.1 Sprint cycle

Planning: select a measurable capability, define scope and acceptance criteria. Preparation: create fixtures, expected outputs and environment prerequisites. Development: implement the smallest useful slice. Testing: check success, boundaries, unsupported inputs and regressions. Review: inspect results and update the backlog. Release: tag the tested version and update documentation.

## 42.2 First four sprints

Sprint 1: initialize TypeScript and CLI, parse a direct GET route and test extraction. Sprint 2: generate a complete ASP.NET Core project, build it and compare responses. Target V0.1 after both sprints pass.

Sprint 3: add supported POST and request DTOs, then expand toward CRUD. Sprint 4: separate controllers and services and validate output structure. Release V0.2 and V0.3 only when their acceptance criteria pass.

## 42.3 Backlog example for V0.1

Required: initialize repository, configure TypeScript and CLI, read source files, detect GET routes, extract literal responses, generate project files, build and test output, report unsupported patterns. Optional: progress display and richer reports.

## 42.4 Definition of Done

New tests and previous regression tests pass. Generated output runs. Source remains unchanged. Unsupported behavior is visible. README, changelog, limitations and release tag are updated.
