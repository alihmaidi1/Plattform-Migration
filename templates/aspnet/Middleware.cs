using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Abstractions;

namespace {{project}}.Support;

/// <summary>Asks functions about requests outside of the controllers.</summary>
public static class Middleware
{
    /// <summary>
    /// Asks the function about every request at or below the path. It answers the request, or gives
    /// null to let it go on.
    /// </summary>
    public static void UseFunction(
        this IApplicationBuilder app,
        Func<HttpRequest, IActionResult?> ask,
        string path = "") => app.Use(async (context, next) =>
    {
        if (context.Request.Path.StartsWithSegments(path) && ask(context.Request) is { } answer)
        {
            // Writes the same JSON as a controller.
            await answer.ExecuteResultAsync(
                new ActionContext(context, new RouteData(), new ActionDescriptor()));
            return;
        }

        await next(context);
    });
}
