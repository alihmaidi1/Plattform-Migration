using System.IO.Compression;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.Net.Http.Headers;

namespace {{project}}.Support;

/// <summary>
/// Reads JSON bodies in the way that express.json() did in the Express project. It answers a
/// request itself when its body cannot be read.
/// </summary>
public static partial class RequestBody
{
    /// <summary>How deep lists and objects of a body can stand inside each other.</summary>
    public const int MaxDepth = 1000;

    private const int MaxLength = 100 * 1024;
    private const string Key = "JsonBody";

    /// <summary>Gives the body that UseJsonBody has read, or null when the request sent no JSON.</summary>
    public static object? ReadBody(this HttpRequest request) => request.HttpContext.Items[Key];

    /// <summary>Reads the body of every request before a controller answers it.</summary>
    public static void UseJsonBody(this WebApplication app) => app.Use(async (context, next) =>
    {
        try
        {
            context.Items[Key] = await ReadJsonAsync(context.Request);
        }
        catch (BadHttpRequestException problem)
        {
            context.Response.StatusCode = problem.StatusCode;
            return;
        }

        await next(context);
    });

    private static async Task<object?> ReadJsonAsync(HttpRequest request)
    {
        var hasBody = request.ContentLength is not null || request.Headers.TransferEncoding.Count > 0;
        if (!hasBody
            || !MediaTypeHeaderValue.TryParse(request.ContentType, out var type)
            || !type.MediaType.Equals("application/json", StringComparison.OrdinalIgnoreCase))
        {
            return {{withoutJson}};
        }

        var encoding = FindEncoding(HeaderUtilities.RemoveQuotes(type.Charset).Value);
        var bytes = await ReadBytesAsync(request);
{{keptBody}}        if (bytes.Length == 0)
        {
            return new Dictionary<string, object?>();
        }

        using var reader = new StreamReader(new MemoryStream(bytes), encoding);
        return Parse(await reader.ReadToEndAsync());
    }

    private static Encoding FindEncoding(string? charset)
    {
        try
        {
            var name = string.IsNullOrEmpty(charset) ? "utf-8" : charset;
            return name.StartsWith("utf-", StringComparison.OrdinalIgnoreCase)
                ? Encoding.GetEncoding(name)
                : throw Refuse(StatusCodes.Status415UnsupportedMediaType);
        }
        catch (Exception problem) when (problem is ArgumentException or NotSupportedException)
        {
            throw Refuse(StatusCodes.Status415UnsupportedMediaType);
        }
    }

    private static async Task<byte[]> ReadBytesAsync(HttpRequest request)
    {
        using var body = Decompress(request);
        using var bytes = new MemoryStream();
        var buffer = new byte[8192];
        try
        {
            for (int count; (count = await body.ReadAsync(buffer)) > 0;)
            {
                bytes.Write(buffer, 0, count);
                if (bytes.Length > MaxLength)
                {
                    throw Refuse(StatusCodes.Status413PayloadTooLarge);
                }
            }
        }
        catch (InvalidDataException)
        {
            throw Refuse(StatusCodes.Status400BadRequest);
        }

        return bytes.ToArray();
    }

    private static Stream Decompress(HttpRequest request) =>
        request.Headers.ContentEncoding.ToString().ToLowerInvariant() switch
        {
            "" or "identity" => request.Body,
            "gzip" => new GZipStream(request.Body, CompressionMode.Decompress),
            "deflate" => new ZLibStream(request.Body, CompressionMode.Decompress),
            "br" => new BrotliStream(request.Body, CompressionMode.Decompress),
            _ => throw Refuse(StatusCodes.Status415UnsupportedMediaType),
        };

    private static object? Parse(string text)
    {
        try
        {
            var options = new JsonDocumentOptions { MaxDepth = MaxDepth };
            using var document = JsonDocument.Parse(RepairEscapes(text), options);
            return document.RootElement.ValueKind is JsonValueKind.Object or JsonValueKind.Array
                ? Read(document.RootElement)
                : throw Refuse(StatusCodes.Status400BadRequest);
        }
        catch (JsonException)
        {
            throw Refuse(StatusCodes.Status400BadRequest);
        }
    }

    private static object Read(JsonElement value) => value.ValueKind switch
    {
        JsonValueKind.Object => ReadFields(value),
        JsonValueKind.Array => value.EnumerateArray().Select(item => (object?)Read(item)).ToList(),
        JsonValueKind.String => value.GetString()!,
        JsonValueKind.Number => value.GetDouble(),
        JsonValueKind.True => true,
        JsonValueKind.False => false,
        _ => JsonValues.JsonNull,
    };

    /// <summary>JavaScript puts names that are whole numbers first, from low to high.</summary>
    private static Dictionary<string, object?> ReadFields(JsonElement value)
    {
        var fields = new Dictionary<string, object?>();
        foreach (var field in value.EnumerateObject())
        {
            fields[field.Name] = Read(field.Value);
        }

        return fields.OrderBy(field => FindIndex(field.Key)).ToDictionary();
    }

    private static uint FindIndex(string name) =>
        uint.TryParse(name, out var index) && index.ToString() == name ? index : uint.MaxValue;

    /// <summary>Replaces half of a pair such as \ud83d, which .NET cannot keep in a text.</summary>
    private static string RepairEscapes(string text) => Escapes().Replace(
        text,
        found => found.Groups["half"].Success ? @"\ufffd" : found.Value);

    [GeneratedRegex(@"\\(?:u[dD][89abAB][\da-fA-F]{2}\\u[dD][c-fC-F][\da-fA-F]{2}|(?<half>u[dD][89a-fA-F][\da-fA-F]{2})|.)")]
    private static partial Regex Escapes();

    private static BadHttpRequestException Refuse(int statusCode) =>
        new("The body of the request cannot be read.", statusCode);
}
