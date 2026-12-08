using Microsoft.Extensions.Options;
using ToggleCtrl.Example;

var builder = WebApplication.CreateBuilder(args);

// Reads ToggleCtrl:BaseAddress and ToggleCtrl:ServerKey from appsettings, user secrets, or the
// environment (ToggleCtrl__ServerKey).
builder.Services.Configure<ToggleCtrlOptions>(builder.Configuration.GetSection("ToggleCtrl"));
builder.Services.AddMemoryCache();
builder.Services.AddHttpClient<ToggleCtrlClient>((services, http) =>
{
    var options = services.GetRequiredService<IOptions<ToggleCtrlOptions>>().Value;
    http.BaseAddress = new Uri(options.BaseAddress.TrimEnd('/') + "/api/sdk/v1/");
    http.DefaultRequestHeaders.Add("Authorization", "Bearer " + options.ServerKey);
    http.Timeout = TimeSpan.FromSeconds(options.TimeoutSeconds);
});

var app = builder.Build();

app.MapGet("/checkout", async (ToggleCtrlClient flags, string userId) =>
{
    var enabled = await flags.IsEnabledAsync("new-checkout", new ToggleCtrlUser(userId), false);
    return enabled ? "new checkout" : "old checkout";
});

app.Run();

public partial class Program;
