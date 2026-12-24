namespace {{project}}.Support;

/// <summary>Uses places in a list in the way the Express project did.</summary>
public static class ListValues
{
    /// <summary>Gives the item at a place, or null when there is none.</summary>
    public static T? At<T>(this List<T> items, double index)
        where T : class =>
        index >= 0 && index < items.Count && double.IsInteger(index) ? items[(int)index] : null;

    /// <summary>
    /// Takes out the item at a place, as splice(index, 1) does, and gives it, or null when there
    /// was none. A negative place counts from the end, so that -1 is the last item.
    /// </summary>
    public static T? Splice<T>(this List<T> items, double index)
        where T : class
    {
        var place = double.IsNaN(index) ? 0 : Math.Truncate(index);
        if (place < 0)
        {
            place = Math.Max(items.Count + place, 0);
        }

        var item = items.At(place);
        if (item is not null)
        {
            items.RemoveAt((int)place);
        }

        return item;
    }

    /// <summary>Puts an item at a place that FindIndex gave. Nothing changes when that was -1.</summary>
    public static void SetAt<T>(this List<T> items, double index, T item)
    {
        if (index == items.Count)
        {
            items.Add(item);
        }
        else if (index >= 0)
        {
            items[(int)index] = item;
        }
    }
}
