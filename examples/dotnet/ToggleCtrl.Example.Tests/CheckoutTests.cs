using Microsoft.AspNetCore.Mvc.Testing;

namespace ToggleCtrl.Example.Tests;

// Runs the example app against a real Toggle Ctrl API. The end-to-end test in
// packages/e2e sets ToggleCtrl__BaseAddress and ToggleCtrl__ServerKey and creates the flag
// "new-checkout" (enabled) in the key's environment.
public class CheckoutTests : IClassFixture<WebApplicationFactory<Program>>
{
    private readonly WebApplicationFactory<Program> _factory;

    public CheckoutTests(WebApplicationFactory<Program> factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task Returns_the_new_checkout_when_the_flag_is_enabled()
    {
        var client = _factory.CreateClient();

        var body = await client.GetStringAsync("/checkout?userId=user-123");

        Assert.Equal("new checkout", body);
    }

    [Fact]
    public async Task Returns_the_default_when_the_key_is_not_valid()
    {
        var client = _factory
            .WithWebHostBuilder(builder => builder.UseSetting("ToggleCtrl:ServerKey", "not-a-key"))
            .CreateClient();

        var body = await client.GetStringAsync("/checkout?userId=user-123");

        Assert.Equal("old checkout", body);
    }

    [Fact]
    public async Task Returns_the_default_when_the_api_is_not_reachable()
    {
        var client = _factory
            .WithWebHostBuilder(builder => builder.UseSetting("ToggleCtrl:BaseAddress", "http://127.0.0.1:1"))
            .CreateClient();

        var body = await client.GetStringAsync("/checkout?userId=user-123");

        Assert.Equal("old checkout", body);
    }
}
