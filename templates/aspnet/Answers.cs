using Microsoft.AspNetCore.Mvc;

namespace {{project}}.Support;

/// <summary>Builds the answers of functions that stand outside of the controllers.</summary>
public static class Answers
{
    /// <summary>Sends the value as JSON, in the same way as a controller.</summary>
    public static IActionResult Json(int statusCode, object? value) =>
        new ObjectResult(value) { StatusCode = statusCode };
}
