using Microsoft.AspNetCore.Mvc.Formatters;
{{usings}}
var builder = WebApplication.CreateBuilder(args);

builder.Services
    .AddControllers(options =>
    {
        // Send null and plain strings as JSON, like every other value.
        options.OutputFormatters.RemoveType<HttpNoContentOutputFormatter>();
        options.OutputFormatters.RemoveType<StringOutputFormatter>();
{{options}}    })
    .AddJsonOptions(options =>
    {
        // Keep JSON keys exactly as they are written in the controllers.
        options.JsonSerializerOptions.PropertyNamingPolicy = null;
{{jsonOptions}}    });

var app = builder.Build();

{{middleware}}app.MapControllers();

{{fallback}}

app.Run();
