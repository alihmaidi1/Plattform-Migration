using Microsoft.AspNetCore.WebUtilities;

namespace {{project}}.Support;

/// <summary>Reads the query of a request in the way the Express project did.</summary>
public static class QueryValues
{
    /// <summary>
    /// Gives the text of a query value, an array when the name is repeated, or null when it is
    /// missing. Unlike Request.Query, it does not ignore the case of the name.
    /// </summary>
    public static object? ReadQuery(this HttpRequest request, string name)
    {
        var values = new List<string>();
        foreach (var pair in new QueryStringEnumerable(request.QueryString.Value))
        {
            if (pair.DecodeName().Span.SequenceEqual(name))
            {
                values.Add(pair.DecodeValue().ToString());
            }
        }

        return values.Count switch
        {
            0 => null,
            1 => values[0],
            _ => values.ToArray(),
        };
    }

    /// <summary>Adds a query value to a response, and nothing when it is missing.</summary>
    public static Dictionary<string, object?> AddIfPresent(
        this Dictionary<string, object?> body, string key, object? value)
    {
        if (value is not null)
        {
            body[key] = value;
        }

        return body;
    }

    /// <summary>Writes a query value inside a text, as JavaScript does.</summary>
    public static string ToText(this object? value) => value switch
    {
        null => "undefined",
        string[] values => string.Join(",", values),
        _ => $"{value}",
    };
}
