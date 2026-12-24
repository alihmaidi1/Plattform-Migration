namespace {{project}}.Support;

/// <summary>Answers requests one after the other, as Node.js does.</summary>
public static class OneAtATime
{
    /// <summary>Without this, two requests could change the same list at the same moment.</summary>
    public static void UseOneAtATime(this WebApplication app)
    {
        var turn = new SemaphoreSlim(1);
        app.Use(async (context, next) =>
        {
{{waitedBody}}            await turn.WaitAsync(context.RequestAborted);
            try
            {
                await next(context);
            }
            finally
            {
                turn.Release();
            }
        });
    }
}
