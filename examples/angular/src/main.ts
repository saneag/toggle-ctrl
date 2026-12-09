import { bootstrapApplication } from "@angular/platform-browser";
import { provideToggleCtrl } from "@toggle-ctrl/angular";
import { createClient } from "@toggle-ctrl/js";

import { AppComponent } from "./app/app.component";

// Without a key the client runs in local mode. Pass `key` with a client SDK key to use the API.
const client = createClient({ defaults: { "new-checkout": false } });

bootstrapApplication(AppComponent, { providers: [provideToggleCtrl(client)] }).catch((error) =>
  console.error(error),
);
