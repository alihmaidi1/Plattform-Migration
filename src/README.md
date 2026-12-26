# Layers

`cli/`, `engine/`, `rules/shared/` and `rules/express/` exist so far. Each other folder is created with its first file.

```
src/
  cli/          the command line: commands, options, messages. No logic
  engine/       gets a request, runs the steps, returns a result, a problem or a question
  rules/
    shared/     rules that fit every framework, and that name none
    express/    everything that knows Express
    aspnet/     everything that knows ASP.NET Core
```

```
cli  ->  engine  ->  rules/express  ->  rules/shared
                 ->  rules/aspnet   ->  rules/shared
```

An arrow means "may use". `npm run lint` refuses every other way. The reasons and details are in the
[`engine-architecture`](../.claude/skills/engine-architecture/SKILL.md) skill.
