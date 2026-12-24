using System.Text.Json;

namespace {{project}}.Support;

/// <summary>
/// Uses the values of a JSON body in the way the Express project did. A value is a string, a
/// double, a bool, a list, a dictionary or JsonNull. It is null when it is missing.
/// </summary>
public static class JsonValues
{
    /// <summary>The null of JSON, which is not the same as a missing value.</summary>
    public static readonly object JsonNull = JsonSerializer.SerializeToElement<object?>(null);

    /// <summary>Gives a field, or null when it is missing. Fails when there is no value to look in.</summary>
    public static object? GetField(this object? value, string name) => value.IsNothing()
        ? throw new InvalidOperationException($"Cannot read '{name}' of a missing value.")
        : value.FindField(name);

    /// <summary>Gives a field, or null when it or the value to look in is missing.</summary>
    public static object? FindField(this object? value, string name) => value switch
    {
        Dictionary<string, object?> fields => fields.GetValueOrDefault(name),
        List<object?> items when name == "length" => (double)items.Count,
        string[] texts when name == "length" => (double)texts.Length,
        string text when name == "length" => (double)text.Length,
        _ => null,
    };

    /// <summary>Tells whether a value is the null of JSON.</summary>
    public static bool IsJsonNull(this object? value) => value is JsonElement;

    /// <summary>Tells whether a value counts as true in JavaScript.</summary>
    public static bool IsFilled(this object? value) =>
        !value.IsNothing() && value is not ("" or 0.0 or double.NaN or false);

    /// <summary>Writes a value of JSON inside a text, as JavaScript does.</summary>
    public static string ToJsonText(this object? value) => value switch
    {
        JsonElement => "null",
        bool answer => answer ? "true" : "false",
        double number => JsonNumbers.WriteNumber(number),
        Dictionary<string, object?> => "[object Object]",
        List<object?> items => string.Join(
            ",", items.Select(item => item.IsNothing() ? "" : item.ToJsonText())),
        _ => value.ToText(),
    };

    private static bool IsNothing(this object? value) => value is null or JsonElement;
}
