import type { AuthScreenProps } from "./auth.types.js";
import { BrandMark } from "./brand-mark.js";
import { LegalLinks } from "./legal/legal-links.js";
import { SignInForm } from "./sign-in-form.js";
import { SignUpForm } from "./sign-up-form.js";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs.js";

export function AuthScreen({ children, heading = "Set up your account." }: AuthScreenProps) {
  const initialTab = new URLSearchParams(window.location.search).has("invite") ? "signup" : "login";
  // Set VITE_SIGNUP_ENABLED=true and rebuild the web image to show the signup form again.
  const signupEnabled = import.meta.env.VITE_SIGNUP_ENABLED !== "false";
  return (
    <main className="grid min-h-svh md:grid-cols-2">
      <section className="bg-secondary text-foreground flex min-h-[36svh] flex-col justify-center px-6 py-10 sm:px-12 md:min-h-svh lg:px-20">
        <BrandMark variant="horizontal" />
        <div className="mt-10 max-w-lg sm:mt-16">
          <p className="text-muted-foreground mb-3 text-xs font-semibold tracking-[0.16em]">
            FEATURE MANAGEMENT
          </p>
          <h1 className="text-foreground text-4xl leading-tight font-bold tracking-tight sm:text-5xl">
            {children ? heading : "Control every release."}
          </h1>
          <p className="text-muted-foreground mt-5 max-w-md text-base leading-relaxed">
            Manage feature flags, stage rollouts, and test changes before they reach everyone.
          </p>
        </div>
      </section>
      <section className="bg-card flex min-h-[64svh] flex-col items-center justify-center gap-6 px-4 py-10 sm:px-8 md:min-h-svh lg:px-16">
        {children ? (
          <div className="border-border bg-card w-full max-w-md rounded-xl border p-5 shadow-sm sm:p-8">
            {children}
          </div>
        ) : signupEnabled ? (
          <Tabs
            className="border-border bg-card w-full max-w-md rounded-xl border p-5 shadow-sm sm:p-8"
            defaultValue={initialTab}
          >
            <TabsList
              className="mb-6 grid h-11 w-full grid-cols-2 gap-2 rounded-none bg-transparent p-0"
              variant="line"
            >
              <TabsTrigger
                className="rounded-none border-0 bg-transparent text-sm outline-none focus-visible:ring-0 focus-visible:outline-none"
                value="login"
              >
                Sign in
              </TabsTrigger>
              <TabsTrigger
                className="rounded-none border-0 bg-transparent text-sm outline-none focus-visible:ring-0 focus-visible:outline-none"
                value="signup"
              >
                Create account
              </TabsTrigger>
            </TabsList>
            <TabsContent value="login">
              <SignInForm />
            </TabsContent>
            <TabsContent value="signup">
              <SignUpForm />
            </TabsContent>
          </Tabs>
        ) : (
          <div className="border-border bg-card w-full max-w-md rounded-xl border p-5 shadow-sm sm:p-8">
            <SignInForm />
          </div>
        )}
        <LegalLinks />
      </section>
    </main>
  );
}
