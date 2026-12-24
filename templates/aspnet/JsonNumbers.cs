using System.Text.Json;
using System.Text.Json.Serialization;

namespace {{project}}.Support;

/// <summary>Sends numbers as JavaScript writes them, and null for one that is too large.</summary>
public class JsonNumbers : JsonConverter<double>
{
    public override double Read(
        ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options) =>
        reader.GetDouble();

    public override void Write(Utf8JsonWriter writer, double value, JsonSerializerOptions options)
    {
        if (double.IsFinite(value))
        {
            writer.WriteRawValue(JsonValues.WriteNumber(value));
        }
        else
        {
            writer.WriteNullValue();
        }
    }
}
