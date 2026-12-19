import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  CalendarDays,
  Eye,
  EyeOff,
  FileText,
  LockKeyhole,
  Mail,
  Play,
  Sparkles,
  UserRound,
} from "lucide-react";
import { api, refresh } from "../services/api";
import { Avatar, Logo, Spin, Tick } from "../components/common";
import { Button } from "../components/ui/button";
const schema = z.object({
  name: z.string().trim().min(1, "Enter your name").max(160).optional(),
  email: z.email("Enter a valid email address"),
  password: z
    .string()
    .min(8, "Use at least 8 characters")
    .refine(
      (s) => new TextEncoder().encode(s).length <= 72,
      "Use at most 72 bytes",
    ),
});
function Preview() {
  return (
    <section className="preview" aria-label="Example meeting preview">
      <div className="illustration">
        <div className="paper">
          <div className="flex items-center gap-3">
            <span className="icon">
              <FileText />
            </span>
            <strong>Sprint planning</strong>
            <small className="ml-auto">Meeting notes</small>
          </div>
          <p>
            Priya will finalize the dashboard design by Friday. Rahul will
            review the API today.
          </p>
        </div>
        <div className="connector">
          <span>
            <Sparkles />
          </span>
        </div>
        <div className="paper actions">
          <strong className="flex items-center gap-2">
            <Sparkles className="text-indigo-600" />
            Action items <span className="badge">2</span>
          </strong>
          {["Finalize dashboard design", "Review the API"].map((t, i) => (
            <div key={t} className="example">
              {i ? <Tick /> : <i />}
              <div>
                <b>{t}</b>
                <small>
                  <CalendarDays />
                  {i ? "Today" : "Friday"}
                </small>
              </div>
              <Avatar name={i ? "Rahul Kumar" : "Priya Shah"} />
            </div>
          ))}
        </div>
      </div>
      <h2>Turn meetings into action.</h2>
      <p>
        Capture decisions, assign owners, and track every follow-up in one
        place.
      </p>
    </section>
  );
}
export function Auth({ signup = false }: { signup?: boolean }) {
  const [show, set] = useState(false);
  const nav = useNavigate();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(schema) });
  const mutation = useMutation({
    mutationFn: ({ path, data }: { path: string; data?: unknown }) =>
      api<{ token: string }>("/auth/" + path, "POST", data),
    onSuccess: ({ token }) => {
      sessionStorage.removeItem("expired");
      sessionStorage.setItem("token", token);
      nav("/", { replace: true });
    },
  });
  return (
    <main className="auth">
      <section className="authLeft">
        <Logo />
        <form
          noValidate
          className="stack"
          onSubmit={handleSubmit((data) =>
            mutation.mutate({ path: signup ? "signup" : "login", data }),
          )}
        >
          <div>
            <h1>{signup ? "Create your account" : "Welcome back"}</h1>
            <p>
              {signup
                ? "Get started with ActionFlow."
                : "Sign in to your ActionFlow workspace."}
            </p>
          </div>
          {sessionStorage.expired && (
            <p role="alert">Session expired. Sign in again.</p>
          )}
          {signup && (
            <label>
              Full name
              <div className="input">
                <UserRound />
                <input
                  autoComplete="name"
                  placeholder="Your full name"
                  {...register("name")}
                />
              </div>
              {errors.name && <small role="alert">{errors.name.message}</small>}
            </label>
          )}
          <label>
            Email address
            <div className="input">
              <Mail />
              <input
                type="email"
                autoComplete="email"
                placeholder="you@company.com"
                {...register("email")}
              />
            </div>
            {errors.email && <small role="alert">{errors.email.message}</small>}
          </label>
          <label>
            Password
            <div className="input">
              <LockKeyhole />
              <input
                autoComplete={signup ? "new-password" : "current-password"}
                type={show ? "text" : "password"}
                placeholder={
                  signup ? "At least 8 characters" : "Enter your password"
                }
                {...register("password")}
              />
              <button
                type="button"
                aria-label="Toggle password visibility"
                onClick={() => set(!show)}
              >
                {show ? <EyeOff /> : <Eye />}
              </button>
            </div>
            {errors.password && (
              <small role="alert">{errors.password.message}</small>
            )}
          </label>
          <Button disabled={mutation.isPending}>
            {mutation.isPending ? (
              <Spin />
            ) : signup ? (
              "Create account"
            ) : (
              "Sign in"
            )}
            <ArrowRight />
          </Button>
          {!signup && (
            <>
              <div className="or">or</div>
              <Button
                variant="outline"
                type="button"
                disabled={mutation.isPending}
                onClick={() => mutation.mutate({ path: "demo" })}
              >
                <Play className="text-indigo-600" />
                Try Demo
              </Button>
            </>
          )}
          <p className="text-center">
            {signup ? "Already have an account?" : "Don’t have an account?"}{" "}
            <Link to={signup ? "/login" : "/signup"}>
              {signup ? "Sign in" : "Sign up"}
            </Link>
          </p>
        </form>
      </section>
      <Preview />
    </main>
  );
}
export function Onboard() {
  const [join, set] = useState(false);
  const mutation = useMutation({
    mutationFn: (value: string) =>
      api(
        join ? "/workspaces/join" : "/workspaces",
        "POST",
        join ? { invitationCode: value } : { name: value },
      ),
    onSuccess: refresh,
  });
  return (
    <main className="center">
      <form
        className="panel stack"
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate(String(new FormData(e.currentTarget).get("value")));
        }}
      >
        <Logo />
        <h1>Set up your workspace</h1>
        <div className="tabs">
          {["Create workspace", "Join workspace"].map((v, i) => (
            <button
              key={v}
              type="button"
              className={join === !!i ? "selected" : ""}
              onClick={() => set(!!i)}
            >
              {v}
            </button>
          ))}
        </div>
        <label>
          {join ? "Invitation code" : "Workspace name"}
          <input
            key={String(join)}
            name="value"
            pattern=".*\S.*"
            title="Enter a value, not just spaces"
            required
            maxLength={160}
          />
        </label>
        <Button disabled={mutation.isPending}>
          {mutation.isPending ? (
            <Spin />
          ) : (
            <>
              Continue <ArrowRight />
            </>
          )}
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            sessionStorage.removeItem("token");
            location.reload();
          }}
        >
          Sign out
        </Button>
      </form>
    </main>
  );
}
