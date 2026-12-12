"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, Calculator, CheckCircle2, Eye, EyeOff, FileText, Lock, Mail, Route, ShieldCheck, Truck, Wrench } from "lucide-react";
import { Logo, ThemeToggle } from "@/components/shell";
import { Button } from "@/components/ui";
import { DEMO_USERS } from "@/lib/data";
import { useStore } from "@/lib/store";
import type { Role } from "@/lib/types";
import { cn } from "@/lib/utils";

const ROLES: { role: Role; icon: typeof ShieldCheck; desc: string }[] = [
  { role: "Admin", icon: ShieldCheck, desc: "Full control" },
  { role: "Operator", icon: Wrench, desc: "Orders & trips" },
  { role: "Accountant", icon: Calculator, desc: "Billing & payments" },
];

export default function LoginPage() {
  const { ready, user, login, toast } = useStore();
  const router = useRouter();
  const [role, setRole] = useState<Role>("Admin");
  const [email, setEmail] = useState(DEMO_USERS.Admin.email);
  const [password, setPassword] = useState("demo@123");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (ready && user) router.replace("/dashboard");
  }, [ready, user, router]);

  const pick = (r: Role) => {
    setRole(r);
    setEmail(DEMO_USERS[r].email);
    setPassword("demo@123");
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || password.length < 4) return toast("Enter a valid email and password", "error");
    setLoading(true);
    setTimeout(() => {
      login({ ...DEMO_USERS[role], email });
      toast(`Welcome back, ${DEMO_USERS[role].name.split(" ")[0]}`);
      router.push("/dashboard");
    }, 600);
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      {/* Brand panel */}
      <div className="relative hidden overflow-hidden bg-neutral-950 p-12 text-white lg:flex lg:flex-col">
        <div className="absolute inset-0 opacity-[0.06]" style={{ backgroundImage: "linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)", backgroundSize: "44px 44px" }} />
        <div className="relative"><Logo light /></div>

        <div className="relative mt-auto max-w-xl">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-amber-300 ring-1 ring-white/10">
            <span className="size-1.5 rounded-full bg-amber-400" /> Built for material suppliers & transporters
          </p>
          <h1 className="mt-5 text-4xl font-semibold leading-[1.15] tracking-tight xl:text-5xl">
            Every brass, every trip,<br /> every rupee <span className="text-amber-400">— accounted for.</span>
          </h1>
          <p className="mt-5 text-base leading-relaxed text-stone-400">
            Manage orders, challans, vehicles, diesel, GST invoices and customer payments for your sand, crush and soil business — from a single dashboard.
          </p>

          <div className="mt-10 grid grid-cols-3 gap-4">
            {[
              { icon: Route, k: "Trip tracking", v: "Loading → Unloading challans" },
              { icon: FileText, k: "GST invoices", v: "PDF, print & WhatsApp" },
              { icon: Truck, k: "Fleet & diesel", v: "Per-vehicle cost insights" },
            ].map((f) => (
              <div key={f.k} className="rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/10">
                <f.icon className="size-5 text-amber-400" />
                <p className="mt-3 text-sm font-medium">{f.k}</p>
                <p className="mt-0.5 text-xs text-stone-400">{f.v}</p>
              </div>
            ))}
          </div>
        </div>
        <p className="relative mt-12 text-xs text-stone-500">© 2026 SupplyFlow · MVP preview</p>
      </div>

      {/* Form */}
      <div className="relative flex items-center justify-center bg-surface px-6 py-12 sm:px-12">
        <ThemeToggle className="absolute right-4 top-4" />
        <div className="w-full max-w-md">
          <div className="lg:hidden mb-10"><Logo /></div>
          <h2 className="text-2xl font-semibold tracking-tight">Sign in to your workspace</h2>
          <p className="mt-1.5 text-sm text-stone-500">Choose a role to explore the demo. Credentials are pre-filled.</p>

          <div className="mt-8 grid grid-cols-3 gap-2">
            {ROLES.map((r) => (
              <button
                key={r.role}
                type="button"
                onClick={() => pick(r.role)}
                className={cn(
                  "relative rounded-xl p-3 text-left ring-1 transition-all cursor-pointer",
                  role === r.role ? "bg-amber-50 ring-2 ring-amber-500" : "ring-stone-200 hover:ring-stone-300 hover:bg-stone-50",
                )}
              >
                {role === r.role && <CheckCircle2 className="absolute right-2 top-2 size-4 text-amber-600" />}
                <r.icon className={cn("size-5", role === r.role ? "text-amber-600" : "text-stone-400")} />
                <p className="mt-2 text-sm font-semibold text-stone-800">{r.role}</p>
                <p className="text-[11px] text-stone-500">{r.desc}</p>
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="mt-6 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-stone-600">Email address</span>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-400" />
                <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" className="h-11 w-full rounded-lg pl-10 pr-3 text-sm ring-1 ring-stone-200 focus:outline-none focus:ring-2 focus:ring-amber-500" />
              </div>
            </label>
            <label className="block">
              <span className="mb-1.5 flex justify-between text-xs font-medium text-stone-600">Password <span className="text-amber-700 hover:underline cursor-pointer">Forgot?</span></span>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-400" />
                <input value={password} onChange={(e) => setPassword(e.target.value)} type={show ? "text" : "password"} className="h-11 w-full rounded-lg pl-10 pr-10 text-sm ring-1 ring-stone-200 focus:outline-none focus:ring-2 focus:ring-amber-500" />
                <button type="button" onClick={() => setShow(!show)} className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 cursor-pointer" aria-label="Toggle password">
                  {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </label>
            <label className="flex items-center gap-2 text-sm text-stone-600">
              <input type="checkbox" defaultChecked className="size-4 rounded accent-amber-500" /> Keep me signed in
            </label>
            <Button type="submit" variant="dark" className="h-11 w-full" loading={loading}>
              Sign in as {role} {!loading && <ArrowRight className="size-4" />}
            </Button>
          </form>

          <div className="mt-8 rounded-xl bg-stone-50 p-4 text-xs text-stone-500 ring-1 ring-stone-100">
            <p className="font-medium text-stone-700">Demo credentials</p>
            <p className="mt-1">Password for all roles: <code className="rounded bg-surface px-1.5 py-0.5 ring-1 ring-stone-200">demo@123</code>. Data is stored locally in this browser — use “Reset demo data” in the profile menu anytime.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
