namespace ToggleCtrl.Example;

public class ToggleCtrlOptions
{
    // The API host, for example https://toggle-ctrl.example.com
    public string BaseAddress { get; set; } = "";

    // A server key. Keep it in configuration or a secret store, never in source code.
    public string ServerKey { get; set; } = "";

    public int CacheSeconds { get; set; } = 60;

    public int TimeoutSeconds { get; set; } = 2;
}
