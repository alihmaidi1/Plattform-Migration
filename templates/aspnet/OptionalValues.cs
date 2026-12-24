namespace {{project}}.Support;

/// <summary>Uses values that can be missing in the way the Express project did.</summary>
public static class OptionalValues
{
    /// <summary>Adds a value to a response, and nothing when it is missing.</summary>
    public static Dictionary<string, object?> AddIfPresent(
        this Dictionary<string, object?> body, string key, object? value)
    {
        if (value is not null)
        {
            body[key] = value;
        }

        return body;
    }

    /// <summary>Writes a value inside a text, as JavaScript does.</summary>
    public static string ToText(this object? value) => value switch
    {
        null => "undefined",
        string[] values => string.Join(",", values),
        _ => $"{value}",
    };
}
