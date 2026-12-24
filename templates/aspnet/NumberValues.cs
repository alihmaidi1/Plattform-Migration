using System.Globalization;
using System.Numerics;
using System.Text.RegularExpressions;

namespace {{project}}.Support;

/// <summary>Turns texts into numbers in the way the Express project did.</summary>
public static partial class NumberValues
{
    /// <summary>What JavaScript counts as space. It is not quite the same as in C#.</summary>
    private static readonly char[] Spaces = (
        "\t\n\v\f\r \u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a" +
        "\u2028\u2029\u202f\u205f\u3000\ufeff").ToCharArray();

    /// <summary>Reads the whole text, as Number(text) does. NaN when it is no number.</summary>
    public static double ToNumber(this object? value)
    {
        var text = ReadText(value);
        if (text is null)
        {
            return double.NaN;
        }

        if (text.Length == 0)
        {
            return 0;
        }

        if (WholeInteger().IsMatch(text))
        {
            return ReadInteger(text);
        }

        return Decimal().IsMatch(text) ? Parse(text) : ReadInfinity(text);
    }

    /// <summary>Reads the digits at the start, as parseInt(text, 10) does. NaN without any.</summary>
    public static double ToInteger(this object? value)
    {
        var digits = FirstDigits().Match(ReadText(value) ?? "");
        return digits.Success ? Parse(digits.Value) : double.NaN;
    }

    /// <summary>JavaScript joins a list before it reads the number.</summary>
    private static string? ReadText(object? value) =>
        (value is string[] values ? string.Join(",", values) : value as string)?.Trim(Spaces);

    private static double Parse(string text) =>
        double.Parse(text, NumberStyles.Float, CultureInfo.InvariantCulture);

    private static double ReadInfinity(string text) => text switch
    {
        "Infinity" or "+Infinity" => double.PositiveInfinity,
        "-Infinity" => double.NegativeInfinity,
        _ => double.NaN,
    };

    /// <summary>Reads 0x1F, 0b101 and 0o17.</summary>
    private static double ReadInteger(string text)
    {
        var numberBase = char.ToLowerInvariant(text[1]) switch { 'x' => 16, 'o' => 8, _ => 2 };
        var number = text[2..].Aggregate(
            BigInteger.Zero, (sum, digit) => (sum * numberBase) + Convert.ToInt32($"{digit}", 16));
        // Unlike a cast, this rounds a large number to the nearest double.
        return Parse(number.ToString(CultureInfo.InvariantCulture));
    }

    [GeneratedRegex(@"^0([xX][0-9a-fA-F]+|[oO][0-7]+|[bB][01]+)\z")]
    private static partial Regex WholeInteger();

    [GeneratedRegex(@"^[+-]?([0-9]+\.?[0-9]*|\.[0-9]+)([eE][+-]?[0-9]+)?\z")]
    private static partial Regex Decimal();

    [GeneratedRegex(@"^[+-]?[0-9]+")]
    private static partial Regex FirstDigits();
}
