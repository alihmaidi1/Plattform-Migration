# Patterns for the generated C# project

The generated project gets a pattern only when the Express source has the same separation, or
when a release of this tool adds it. Showing what .NET can do is no reason. `aspnet-generation`
says which answers may differ from the source (D-036).

| Release | What it may bring |
| --- | --- |
| V0.2 | Middleware |
| V0.3 | Service Layer, Dependency Injection, DTO |
| V0.6 | Entity Framework, which already is a Repository and a Unit of Work |
| V1.7 | Transactions |

The other patterns are here to recognize them in a source project, and to answer questions.

## Dependency Injection

**Problem:** a class needs others, and should not create them.

```csharp
public interface IClock { DateTimeOffset Now { get; } }

public sealed class SystemClock : IClock { public DateTimeOffset Now => DateTimeOffset.UtcNow; }

public sealed class ReportService(IClock clock)
{
    public string Title() => $"Report {clock.Now:yyyy}";
}

public static class Registration
{
    public static void AddReports(this IServiceCollection services)
    {
        services.AddSingleton<IClock, SystemClock>();
        services.AddScoped<ReportService>();
    }
}
```

| Lifetime | One object for | Use for |
| --- | --- | --- |
| `Singleton` | The whole program | Parts without state, or safe for many threads |
| `Scoped` | One request | `DbContext`, services that use it |
| `Transient` | Each use | Small parts without state |

- **Not when:** a class has one use and no replacement. Register the class itself, without an
  interface.
- A `Singleton` must not hold a `Scoped` object: it would keep it after the request ends.

## Service Layer

**Problem:** the controller holds the rules of the application next to details of HTTP.

```csharp
public sealed class DiscountService
{
    public decimal Apply(decimal price, int age) => age < 18 ? price * 0.8m : price;
}

[ApiController]
public sealed class PriceController(DiscountService discounts) : ControllerBase
{
    // Only HTTP: read the input, choose the status.
    [HttpGet("/price")]
    public IActionResult Get(decimal price, int age) =>
        price < 0 ? BadRequest() : Ok(discounts.Apply(price, age));
}
```

- **Not when:** the service would only pass the call on, as for the static JSON of V0.1.

## DTO

**Problem:** what is sent should not depend on what is stored.

```csharp
public sealed class Student
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public string PasswordHash { get; set; } = "";
}

/// <summary>What the client sees. A new column of Student does not leak.</summary>
public sealed record StudentDto(int Id, string Name);
```

- **Not when:** the shape is used once and never read again, as the anonymous objects of V0.1.

## Mapper

**Problem:** the same conversion between two shapes is written in several places.

```csharp
public sealed record Row(int Id, string Name, string Secret);
public sealed record RowDto(int Id, string Name);

public static class RowMapping
{
    public static RowDto ToDto(this Row row) => new(row.Id, row.Name);
}
```

- **Not when:** a library would do it by names. A renamed property then fails while the
  program runs and not while it compiles.

## Repository

**Problem:** the rules should not know how data is stored.

```csharp
public sealed record Order(int Id, decimal Total);

public interface IOrderRepository
{
    Task<Order?> FindAsync(int id, CancellationToken cancellation);
    void Add(Order order);
}

public sealed class MemoryOrders : IOrderRepository
{
    private readonly Dictionary<int, Order> _orders = [];

    public Task<Order?> FindAsync(int id, CancellationToken cancellation) =>
        Task.FromResult(_orders.GetValueOrDefault(id));

    public void Add(Order order) => _orders[order.Id] = order;
}
```

- **Not when:** Entity Framework is used directly and nothing else is planned. `DbSet` already is
  a repository, and a generic `IRepository<T>` over it hides `Include` and projections.

## Unit of Work

**Problem:** several changes must be saved together or not at all.

```csharp
public sealed class Account { public int Id { get; set; } public decimal Balance { get; set; } }

public sealed class BankContext(DbContextOptions<BankContext> options) : DbContext(options)
{
    public DbSet<Account> Accounts => Set<Account>();
}

public sealed class TransferService(BankContext db)
{
    public async Task MoveAsync(int from, int to, decimal amount)
    {
        var source = await db.Accounts.SingleAsync(account => account.Id == from);
        var target = await db.Accounts.SingleAsync(account => account.Id == to);
        source.Balance -= amount;
        target.Balance += amount;
        // One transaction for both changes.
        await db.SaveChangesAsync();
    }
}
```

- **Not when:** a class of our own would only call `SaveChangesAsync`. `DbContext` already is
  the unit of work.

## Specification

**Problem:** the same condition is needed in queries and in rules.

```csharp
public sealed record Customer(int Age, bool IsActive);

public static class CustomerSpecs
{
    // An expression, so that Entity Framework can turn it into SQL.
    public static readonly Expression<Func<Customer, bool>> CanOrder =
        customer => customer.IsActive && customer.Age >= 18;
}

public static class CustomerQueries
{
    public static IQueryable<Customer> WhoCanOrder(this IQueryable<Customer> customers) =>
        customers.Where(CustomerSpecs.CanOrder);
}
```

- **Not when:** the condition stands in one query.

## Entity and Value Object

**Problem:** some things are the same because of their identity, others because of their
values.

```csharp
/// <summary>A value: two amounts with the same content are equal, and none is ever wrong.</summary>
public readonly record struct Money
{
    public decimal Amount { get; }
    public string Currency { get; }

    public Money(decimal amount, string currency)
    {
        ArgumentOutOfRangeException.ThrowIfNegative(amount);
        (Amount, Currency) = (amount, currency);
    }
}

/// <summary>An entity: it stays the same invoice when its amount changes.</summary>
public sealed class Invoice(Guid id)
{
    public Guid Id { get; } = id;
    public Money Total { get; private set; } = new(0, "EUR");

    public void ChangeTotal(Money total) => Total = total;
}
```

- **Not when:** the data is only read and sent. A record is enough.

## Aggregate

**Problem:** a rule covers several objects, and somebody could change one of them past it.

```csharp
public sealed class Cart
{
    private readonly List<string> _items = [];

    public IReadOnlyList<string> Items => _items;

    // The only way in, so the limit always holds.
    public void Add(string item)
    {
        if (_items.Count == 10) throw new InvalidOperationException("A cart holds 10 items.");
        _items.Add(item);
    }
}
```

- **Not when:** no rule connects the objects. Large aggregates block each other when saving.

## Domain Event

**Problem:** something happened, and other parts react without the first one knowing them.

```csharp
public sealed record OrderPlaced(int OrderId);

public interface IHandle<in TEvent> { Task HandleAsync(TEvent happened); }

public sealed class SendMail : IHandle<OrderPlaced>
{
    public Task HandleAsync(OrderPlaced happened) => Task.CompletedTask;
}

public sealed class Events(IServiceProvider services)
{
    public async Task PublishAsync<TEvent>(TEvent happened)
    {
        foreach (var handler in services.GetServices<IHandle<TEvent>>())
            await handler.HandleAsync(happened);
    }
}
```

- **Not when:** the second step must happen. Call it, so that the reader sees it.

## Options

**Problem:** settings are read as text in many places.

```csharp
public sealed class MailOptions
{
    [Required] public string Host { get; init; } = "";
    [Range(1, 65535)] public int Port { get; init; } = 25;
}

public static class MailRegistration
{
    public static void AddMail(this WebApplicationBuilder builder) =>
        builder.Services
            .AddOptions<MailOptions>()
            .BindConfiguration("Mail")
            .ValidateDataAnnotations()
            // A wrong setting stops the start, not the first mail.
            .ValidateOnStart();
}
```

- **Not when:** there is one value, such as a port. Read it once in `Program.cs`.

## Middleware

**Problem:** every request needs something, such as a log entry or a check.

```csharp
public sealed class TimingMiddleware(RequestDelegate next, ILogger<TimingMiddleware> logger)
{
    public async Task InvokeAsync(HttpContext context)
    {
        var start = Stopwatch.GetTimestamp();
        await next(context);
        logger.LogInformation("{Path} took {Time}", context.Request.Path,
            Stopwatch.GetElapsedTime(start));
    }
}
```

- This is what `app.use(fn)` is in Express. The order matters in both. The engine writes one
  helper, `Support/Middleware.cs`, that asks a function for each `app.use(fn)` (D-032).
- **Not when:** only some actions need it. Use a filter or an attribute.

## CQRS and Mediator

**Problem:** reading and changing data need different models, or each request its own class.

```csharp
public sealed record GetStudent(int Id);
public sealed record RenameStudent(int Id, string Name);

public sealed class GetStudentHandler
{
    // Reads exactly what the page shows.
    public string Handle(GetStudent query) => $"Student {query.Id}";
}

public sealed class RenameStudentHandler
{
    // Checks the rules and changes something.
    public void Handle(RenameStudent command) =>
        ArgumentException.ThrowIfNullOrWhiteSpace(command.Name);
}
```

- A mediator sends each request to its handler by type. CQRS works without one.
- **Not when:** the application is mostly forms over tables. It doubles the number of files.
- Check the licence of a mediator library first (`dependency-management`).

## Optimistic Concurrency

**Problem:** two users change the same row, and the second one overwrites the first.

```csharp
public sealed class Product
{
    public int Id { get; set; }
    public int Stock { get; set; }

    // The update fails when another one was faster.
    [ConcurrencyCheck] public int Version { get; set; }
}

public static class Stock
{
    public static async Task<bool> TrySaveAsync(DbContext db)
    {
        try { await db.SaveChangesAsync(); return true; }
        catch (DbUpdateConcurrencyException) { return false; }
    }
}
```

- **Not when:** the last change should win. Say so in the code.

## Cache-Aside

**Problem:** the same slow answer is asked for often.

```csharp
public sealed class Countries(IMemoryCache cache)
{
    public Task<string[]?> GetAsync() =>
        cache.GetOrCreateAsync("countries", entry =>
        {
            entry.AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(10);
            return LoadAsync();
        });

    private static Task<string[]> LoadAsync() => Task.FromResult(new[] { "Syria", "Germany" });
}
```

- **Not when:** nobody measured that it is slow, or an old answer does harm.

## Resilience: Timeout, Retry, Circuit Breaker

**Problem:** another service is slow or down, and takes this one with it.

```csharp
/// <summary>After three failures it stops calling for a while, so that the other side can recover.</summary>
public sealed class CircuitBreaker(TimeProvider time)
{
    private int _failures;
    private DateTimeOffset _openUntil;

    // Not safe for several threads. A library is better for real use.
    public async Task<T> CallAsync<T>(Func<CancellationToken, Task<T>> action)
    {
        if (time.GetUtcNow() < _openUntil) throw new InvalidOperationException("Not available.");
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(5));
        try
        {
            var result = await action(timeout.Token);
            _failures = 0;
            return result;
        }
        catch
        {
            if (++_failures >= 3) _openUntil = time.GetUtcNow().AddSeconds(30);
            throw;
        }
    }
}
```

- **Bulkhead** is the related idea of limiting how many calls run at once.
- **Not when:** the call stays in the same process.

## Background Queue

**Problem:** a request should not wait for long work.

```csharp
public sealed class MailQueue
{
    private readonly Channel<string> _mails = Channel.CreateBounded<string>(100);

    public ValueTask AddAsync(string mail) => _mails.Writer.WriteAsync(mail);

    public IAsyncEnumerable<string> ReadAllAsync(CancellationToken stop) =>
        _mails.Reader.ReadAllAsync(stop);
}

public sealed class MailWorker(MailQueue queue, ILogger<MailWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var mail in queue.ReadAllAsync(stoppingToken))
            logger.LogInformation("Sending {Mail}", mail);
    }
}
```

- Also called Producer and Consumer. What is in the queue is lost when the program ends.
- **Not when:** the client has to know the result. Then it must wait, or ask again later.

## Outbox

**Problem:** data is saved and a message is sent, and the program stops between the two.

```csharp
public sealed class OutboxMessage
{
    public int Id { get; set; }
    public string Content { get; set; } = "";
    public DateTimeOffset? SentAt { get; set; }
}

public static class Outbox
{
    // The message is saved in the same transaction as the data. A worker sends it afterwards.
    public static async Task SaveWithMessageAsync(DbContext db, object data, string message)
    {
        db.Add(data);
        db.Add(new OutboxMessage { Content = message });
        await db.SaveChangesAsync();
    }
}
```

- The worker may send a message twice, so the receiver needs an Idempotency Key.
- **Not when:** a lost message does no harm.

## Idempotency Key

**Problem:** the same request arrives twice, and must not act twice.

```csharp
public sealed class Payments
{
    private readonly ConcurrentDictionary<string, Lazy<int>> _done = new();
    private int _nextId;

    // The same key gives the first result again.
    public int Pay(string key) =>
        _done.GetOrAdd(key, _ => new Lazy<int>(() => Interlocked.Increment(ref _nextId))).Value;
}
```

- In a real service the keys are in the database, with a unique index.
- **Not when:** doing it twice has the same effect anyway, as for `PUT` with the full value.
