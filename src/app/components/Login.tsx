"use client";
import { useState } from "react";
import Link from "next/link";
import { readRecentProject } from "@/lib/recent-project";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { FieldMark } from "./FieldMark";
import styles from "./Login.module.css";
import { type Company, type User } from "@/lib/domain";
import { apiRequest } from "@/lib/api-client";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
export function Login({
  mode,
  users,
  companies,
  startProject,
}: {
  mode: "demo" | "neon" | "unconfigured";
  users: User[];
  companies: Company[];
  startProject: boolean;
}) {
  const [companyId, setCompanyId] = useState("");
  const [userId, setUserId] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await apiRequest<{ redirectTo: string; user: User }>(
        "/api/auth/login",
        {
          method: "POST",
          body: JSON.stringify(
            mode === "demo" ? { userId } : { email, password },
          ),
        },
      );
      const home =
        result.user.role === "admin" && !readRecentProject(result.user.id, mode)
          ? "/projects"
          : result.redirectTo;
      window.location.replace(
        startProject && result.user.role === "admin" ? "/setup" : home,
      );
    } catch (error) {
      setError(error instanceof Error ? error.message : "Sign-in failed.");
      setBusy(false);
    }
  }
  return (
    <main className={styles.page}>
      <section className={styles.entry} aria-labelledby="signin-title">
        <div className={styles.brand}>
          <FieldMark />
          FieldTrack
        </div>
        <div className={styles.formArea}>
          <h1 id="signin-title">
            Sign in<span>.</span>
          </h1>
          <p className={styles.intro}>
            {startProject
              ? "Sign in as a project administrator to start setup."
              : "Open your project workspace."}
          </p>
          {mode === "unconfigured" ? (
            <div
              role="status"
              className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
            >
              This workspace is being set up. Sign-in will be available when the
              database is connected.
            </div>
          ) : (
            <form onSubmit={submit} aria-busy={busy}>
              <fieldset disabled={busy} className="space-y-5 min-w-0">
                {mode === "demo" ? (
                  <>
                    <div className={styles.sampleNotice}>
                      Demo workspace · sample data. Changes reset when the local
                      server restarts.
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="company">Company</Label>
                      <select
                        id="company"
                        className="field-select"
                        value={companyId}
                        onChange={(e) => {
                          setCompanyId(e.target.value);
                          setUserId("");
                        }}
                        required
                      >
                        <option value="">Choose your company</option>
                        {companies.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="user">User</Label>
                      <select
                        id="user"
                        className="field-select"
                        value={userId}
                        onChange={(e) => setUserId(e.target.value)}
                        required
                        disabled={!companyId}
                      >
                        <option value="">Choose your name</option>
                        {users
                          .filter((u) => u.companyId === companyId)
                          .map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.name} · {u.role}
                            </option>
                          ))}
                      </select>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="email">Email</Label>
                      <Input
                        id="email"
                        type="email"
                        inputMode="email"
                        autoCapitalize="none"
                        spellCheck={false}
                        autoComplete="username"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        className="h-12"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="password">Password</Label>
                      <Input
                        id="password"
                        type="password"
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        className="h-12"
                      />
                    </div>
                  </>
                )}
                {error && (
                  <p role="alert" className="text-sm text-red-700">
                    {error}
                  </p>
                )}
                <Button disabled={busy} className="h-12 w-full text-base">
                  {busy ? "Signing in…" : "Open workspace"}
                  <ArrowRight className="size-4" />
                </Button>
              </fieldset>
            </form>
          )}
          <Link href="/demo" className={styles.demoLink}>
            Explore the demo <ArrowUpRight size={17} aria-hidden="true" />
          </Link>
        </div>
      </section>
      <aside className={styles.project} aria-labelledby="preview-title">
        <div className={styles.projectInner}>
          <h2 id="preview-title">
            Northbank <br />
            commissioning<span>.</span>
          </h2>
          <p>Read-only sample project</p>
          <Link
            className={styles.record}
            href="/demo?area=A&status=late&activity=NB-014#record"
          >
            <span className={styles.recordHead}>
              <strong>AHU-01</strong>
              <ArrowUpRight size={24} aria-hidden="true" />
            </span>
            <span className={styles.recordTask}>Functional test</span>
            <span className={styles.recordMeta}>
              <span>Required evidence</span>
              <strong>Torque Report</strong>
            </span>
          </Link>
        </div>
        <small className={styles.credit}>
          Summit at ORNL ·{" "}
          <a href="https://commons.wikimedia.org/wiki/File:Summit_Supercomputer_2018.jpg">
            OLCF / Carlos Jones
          </a>{" "}
          · <a href="https://creativecommons.org/licenses/by/2.0/">CC BY 2.0</a>
        </small>
      </aside>
    </main>
  );
}
