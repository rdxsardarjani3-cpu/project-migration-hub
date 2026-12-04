import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { BookOpenText, Eye, EyeOff, Headphones, Loader2, MailCheck, MessageCircle, ShieldCheck, Star } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MemberCounts } from "@/components/site/MemberCounts";
import { ReaderCountries } from "@/components/site/ReaderCountries";
import { Checkbox } from "@/components/ui/checkbox";
import { CountrySelect } from "@/components/site/CountrySelect";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { ALLOWED_EMAIL_HINT, isAllowedLoginEmail, createReaderAccount, safeReaderReturn, signInOnly, USERNAME_HINT } from "@/lib/login";
import { cn } from "@/lib/utils";
import { SUPPORT_WHATSAPP_DISPLAY, supportWhatsAppLink } from "@/lib/support";

type LoginSearch = { redirect?: string; mode?: "signup" };
const RETURN_KEY = "nf-login-return";

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>): LoginSearch => {
    const out: LoginSearch = {};
    if (typeof search["redirect"] === "string") out.redirect = search["redirect"];
    if (search["mode"] === "signup") out.mode = "signup";
    return out;
  },
  head: () => ({
    meta: [
      { title: "Sign in or Sign up — Novels Forever" },
      { name: "description", content: "Sign in to Novels Forever, or sign up for a free reader account with your email and a password." },
      { property: "og:title", content: "Sign in or Sign up — Novels Forever" },
      { property: "og:description", content: "Join the Novels Forever reader community with just your email and a password." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const { redirect, mode: startMode } = Route.useSearch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup">(startMode === "signup" ? "signup" : "signin");
  const [confirm, setConfirm] = useState("");
  const [username, setUsername] = useState("");
  const [country, setCountry] = useState("");
  const [humanConfirmed, setHumanConfirmed] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [resetSentTo, setResetSentTo] = useState<string | null>(null);

  // Already signed in: continue where the reader was.
  useEffect(() => {
    if (redirect) sessionStorage.setItem(RETURN_KEY, redirect);
    const go = async () => {
      const { data: u } = await supabase.auth.getUser();
      if (u.user) {
        const { data: role } = await supabase
          .from("user_roles").select("role").eq("user_id", u.user.id).in("role", ["admin", "helper"]);
        const roles = (role ?? []).map((r) => r.role);
        if (roles.includes("admin")) {
          sessionStorage.removeItem(RETURN_KEY);
          void navigate({ to: "/admin", replace: true });
          return;
        }
        if (roles.includes("helper")) {
          sessionStorage.removeItem(RETURN_KEY);
          void navigate({ to: "/helping-zone", replace: true });
          return;
        }
      }
      const target = safeReaderReturn(sessionStorage.getItem(RETURN_KEY), window.location.origin);
      sessionStorage.removeItem(RETURN_KEY);
      void navigate({ to: target, replace: true });
    };
    void supabase.auth.getUser().then(({ data }) => {
      if (data.user) void go();
    });
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN") void go();
    });
    return () => data.subscription.unsubscribe();
  }, [navigate, redirect]);

  const switchMode = (next: "signin" | "signup") => {
    setMode(next);
    setForgot(false);
    setConfirm("");
    setUsername("");
    setHumanConfirmed(false);
  };

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!isAllowedLoginEmail(cleanEmail)) {
      toast.error(ALLOWED_EMAIL_HINT);
      return;
    }
    setBusy(true);
    try {
      if (forgot) {
        const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) toast.error("Could not send the reset link. Please try again.");
        else setResetSentTo(cleanEmail);
        return;
      }
      if (mode === "signup" && password !== confirm) {
        toast.error("The two passwords don't match.");
        return;
      }
      const result =
        mode === "signup"
          ? await createReaderAccount(supabase.auth, cleanEmail, password, username, async (name) => {
              const { data, error } = await supabase.rpc("is_username_available", { _name: name });
              return !error && data === true;
            }, country, humanConfirmed, `${window.location.origin}/login`)
          : await signInOnly(supabase.auth, cleanEmail, password);
      if (result === "signed-in") toast.success("Welcome back!");
      else if (result === "created") toast.success("Your account is ready — welcome to Novels Forever!");
      else if (result === "confirm-email") {
        toast.success(`Almost there! We sent a confirmation link to ${cleanEmail}. Open it to finish creating your account.`, { duration: 15000 });
        switchMode("signin");
      }
      else if (result === "wrong-password")
        toast.error("Wrong email or password. New here? Tap Sign up to create your account.", {
          action: { label: "Sign up", onClick: () => switchMode("signup") },
        });
      else if (result === "exists")
        toast.error("This email already has an account. Please sign in.", {
          action: { label: "Sign in", onClick: () => switchMode("signin") },
        });
      else if (result === "bad-username") toast.error(`Please choose a different username. ${USERNAME_HINT}`);
      else if (result === "bad-country") toast.error("Please select your country.");
      else if (result === "human-unchecked") toast.error("Please tick the human confirmation checkbox.");
      else if (result === "username-taken") toast.error("This username is already taken. Please try another one.");
      else if (result === "weak-password") toast.error("This password is too easy to guess. Please choose a stronger one.");
      else toast.error("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:py-20">
      <aside className="relative hidden overflow-hidden rounded-3xl border border-border lg:block">
        <img src="/media/hero-library.jpg" alt="" className="absolute inset-0 h-full w-full object-cover opacity-50" />
        <div className="absolute inset-0 bg-night opacity-80" />
        <div className="relative flex min-h-[520px] flex-col justify-end p-10">
          <p className="text-xs uppercase tracking-[0.3em] text-primary">Reader community</p>
          <h2 className="mt-3 font-display text-5xl font-semibold leading-tight">
            Every story, <span className="text-gold">one magical library</span>
          </h2>
          <ul className="mt-8 space-y-4 text-sm text-muted-foreground">
            <li className="flex items-center gap-3"><Star className="h-5 w-5 text-primary" /> Rate and review your favourite novels</li>
            <li className="flex items-center gap-3"><Headphones className="h-5 w-5 text-primary" /> Keep listening to 1,000+ audio episodes</li>
            <li className="flex items-center gap-3"><ShieldCheck className="h-5 w-5 text-primary" /> Just your email and a password — no waiting</li>
          </ul>
          <MemberCounts className="mt-8" />
        </div>
      </aside>

      <section className="gold-frame rounded-3xl bg-card-grad p-6 sm:p-10">
        <div className="flex items-center gap-2 text-primary">
          <BookOpenText className="h-5 w-5" />
          <span className="text-xs uppercase tracking-[0.3em]">Novels Forever</span>
        </div>
        <h1 className="mt-3 font-display text-4xl font-semibold sm:text-5xl">
          {forgot ? "Reset your password" : mode === "signup" ? "Create your account" : "Welcome back"}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {forgot
            ? "Message us on WhatsApp with your account email and we'll help you get back in."
            : mode === "signup"
              ? "Pick your username, country, email and password — join the Novels Forever community."
              : "Already have an account? Sign in with your email and password."}
        </p>

        {!forgot && !resetSentTo && (
          <div role="tablist" aria-label="Sign in or sign up" className="mt-6 grid grid-cols-2 gap-1 rounded-full border border-border bg-background/40 p-1">
            {(["signin", "signup"] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => switchMode(m)}
                className={cn(
                  "rounded-full px-4 py-2 text-sm font-medium transition-colors",
                  mode === m ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-primary",
                )}
              >
                {m === "signin" ? "Sign in" : "Sign up"}
              </button>
            ))}
          </div>
        )}

        <MemberCounts className="mt-6 lg:hidden" />

        {forgot ? (
          <div className="mt-8 rounded-2xl border border-primary/40 bg-primary/5 p-6 text-center">
            <MessageCircle className="mx-auto h-10 w-10 text-primary" />
            <p className="mt-3 font-medium">Contact us on WhatsApp</p>
            <p className="mt-1 text-sm text-muted-foreground">Send the email you signed up with to {SUPPORT_WHATSAPP_DISPLAY}. We'll set a new password for you.</p>
            <Button variant="gold" size="xl" className="mt-4 w-full" asChild>
              <a href={supportWhatsAppLink(email)} target="_blank" rel="noopener noreferrer"><MessageCircle /> Open WhatsApp</a>
            </Button>
            <Button variant="link" className="mt-2" onClick={() => setForgot(false)}>Back to sign in</Button>
          </div>
        ) : resetSentTo ? (
          <div className="mt-8 rounded-2xl border border-primary/40 bg-primary/5 p-6 text-center">
            <MailCheck className="mx-auto h-10 w-10 text-primary" />
            <p className="mt-3 font-medium">Check your inbox</p>
            <p className="mt-1 text-sm text-muted-foreground">We sent a password reset link to {resetSentTo}.</p>
            <Button variant="link" className="mt-3" onClick={() => { setForgot(false); setResetSentTo(null); }}>Back to sign in</Button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-8 space-y-4">
            {!forgot && mode === "signup" && (
              <div className="space-y-1.5">
                <Label htmlFor="login-username">Username</Label>
                <Input
                  id="login-username"
                  required
                  minLength={3}
                  maxLength={32}
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s+/g, ""))}
                  placeholder="e.g. novel.lover"
                  className="h-11"
                />
                <p className="text-xs text-muted-foreground">{USERNAME_HINT} Shown on your reviews and requests.</p>
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="login-email">Email</Label>
              <Input id="login-email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@gmail.com or you@outlook.com" className="h-11" />
              <p className="text-xs text-muted-foreground">{ALLOWED_EMAIL_HINT}</p>
            </div>
            {!forgot && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="login-password">Password</Label>
                  {mode === "signin" && (
                    <button type="button" className="text-xs text-primary hover:underline" onClick={() => setForgot(true)}>Forgot password?</button>
                  )}
                </div>
                <div className="relative">
                  <Input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={8}
                    autoComplete={mode === "signup" ? "new-password" : "current-password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="h-11 pr-11"
                  />
                  <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword((v) => !v)} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground hover:text-primary">
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            )}
            {!forgot && mode === "signup" && (
              <div className="space-y-1.5">
                <Label htmlFor="login-country">Country</Label>
                <CountrySelect id="login-country" value={country} onChange={setCountry} />
              </div>
            )}
            {!forgot && mode === "signup" && (
              <div className="space-y-1.5">
                <Label htmlFor="login-confirm">Confirm password</Label>
                <Input
                  id="login-confirm"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="Type the password again"
                  className="h-11"
                />
              </div>
            )}
            {!forgot && mode === "signup" && (
              <div className={cn("flex items-center gap-3 rounded-md border px-4 py-4 transition-colors", humanConfirmed ? "border-primary/50 bg-primary/5" : "border-border bg-background/40")}>
                <Checkbox id="login-human" checked={humanConfirmed} onCheckedChange={(checked) => setHumanConfirmed(checked === true)} className="h-6 w-6" />
                <Label htmlFor="login-human" className="flex-1 cursor-pointer">I'm human</Label>
                {humanConfirmed && <span className="text-xs text-primary motion-safe:animate-in motion-safe:fade-in">Confirmed</span>}
              </div>
            )}
            <Button type="submit" variant="gold" size="xl" className="w-full" disabled={busy || (!forgot && mode === "signup" && (!country || !humanConfirmed))}>
              {busy && <Loader2 className="animate-spin" />}
              {forgot ? "Send reset link" : mode === "signup" ? "Create account" : "Sign in"}
            </Button>
            {forgot && (
              <Button type="button" variant="link" className="w-full" onClick={() => setForgot(false)}>Back to sign in</Button>
            )}
            {!forgot && (
              <p className="text-center text-sm text-muted-foreground">
                {mode === "signin" ? "New here? " : "Already have an account? "}
                <button type="button" className="font-medium text-primary hover:underline" onClick={() => switchMode(mode === "signin" ? "signup" : "signin")}>
                  {mode === "signin" ? "Create an account" : "Sign in"}
                </button>
              </p>
            )}
          </form>
        )}

        {!forgot && <ReaderCountries />}

        <p className="mt-8 text-center text-xs text-muted-foreground">
          <Link to="/" className="hover:text-primary">Back to the library</Link>
        </p>
      </section>
    </div>
  );
}
