using System.Globalization;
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
            writer.WriteRawValue(WriteNumber(value));
        }
        else
        {
            writer.WriteNullValue();
        }
    }

    /// <summary>Writes a number as JavaScript does, such as 0.000001 and not 1E-06.</summary>
    public static string WriteNumber(double number)
    {
        if (number == 0)
        {
            return "0";
        }

        var text = number.ToString("R", CultureInfo.InvariantCulture);
        var parts = text.Split('E');
        if (!double.IsFinite(number) || parts.Length == 1)
        {
            return text;
        }

        var exponent = int.Parse(parts[1], CultureInfo.InvariantCulture);
        return exponent is >= 21 or < -6
            ? $"{parts[0]}e{(exponent > 0 ? "+" : "")}{exponent}"
            : decimal.Parse(text, NumberStyles.Float, CultureInfo.InvariantCulture)
                .ToString(CultureInfo.InvariantCulture);
    }
}
