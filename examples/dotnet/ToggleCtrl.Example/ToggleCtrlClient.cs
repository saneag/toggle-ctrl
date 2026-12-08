using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Options;

namespace ToggleCtrl.Example;

public class ToggleCtrlClient
{
    private const string PauseCacheKey = "toggle-ctrl:paused";

    private readonly HttpClient _http;
    private readonly IMemoryCache _cache;
    private readonly ToggleCtrlOptions _options;

    public ToggleCtrlClient(HttpClient http, IMemoryCache cache, IOptions<ToggleCtrlOptions> options)
    {
        _http = http;
        _cache = cache;
        _options = options.Value;
    }

    // Returns defaultValue when the flag is unknown or the request fails for any reason.
    public async Task<bool> IsEnabledAsync(string flag, ToggleCtrlUser user, bool defaultValue)
    {
        var flags = await GetFlagsAsync(user);
        return flags is not null && flags.TryGetValue(flag, out var value) ? value : defaultValue;
    }

    private async Task<Dictionary<string, bool>?> GetFlagsAsync(ToggleCtrlUser user)
    {
        var cacheKey = "toggle-ctrl:flags:" + JsonSerializer.Serialize(user);
        if (_cache.TryGetValue(cacheKey, out Dictionary<string, bool>? cached))
        {
            return cached;
        }
        // After a 429, make no requests until Retry-After has passed.
        if (_cache.TryGetValue(PauseCacheKey, out _))
        {
            return null;
        }

        try
        {
            var response = await _http.PostAsJsonAsync("flags", new { user });
            if (response.StatusCode == HttpStatusCode.TooManyRequests)
            {
                var seconds = response.Headers.RetryAfter?.Delta?.TotalSeconds ?? 60;
                _cache.Set(PauseCacheKey, true, TimeSpan.FromSeconds(seconds));
                return null;
            }
            if (!response.IsSuccessStatusCode)
            {
                return null;
            }

            var body = await response.Content.ReadFromJsonAsync<FlagsResponse>();
            if (body is null)
            {
                return null;
            }
            _cache.Set(cacheKey, body.Flags, TimeSpan.FromSeconds(_options.CacheSeconds));
            return body.Flags;
        }
        catch (Exception exception) when (
            exception is HttpRequestException or TaskCanceledException or JsonException)
        {
            return null;
        }
    }

    private record FlagsResponse(Dictionary<string, bool> Flags);
}
