using Microsoft.AspNetCore.Mvc.ModelBinding.Metadata;

namespace {{project}}.Support;

/// <summary>
/// Passes a value of the path on as it is. Without this, ASP.NET Core answers 400 when it holds
/// only spaces, as in /students/%20.
/// </summary>
public class KeepBlankText : IDisplayMetadataProvider
{
    public void CreateDisplayMetadata(DisplayMetadataProviderContext context)
    {
        context.DisplayMetadata.ConvertEmptyStringToNull = false;
    }
}
