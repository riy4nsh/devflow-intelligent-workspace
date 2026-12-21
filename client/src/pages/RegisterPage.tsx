import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { registerSchema, type RegisterInput } from '@devflow/shared';
import {
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  FolderKanban,
  Lock,
  Mail,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  User,
  Users,
} from 'lucide-react';
import { ApiClientError } from '../api/client';
import { Avatar } from '../components/Avatar';
import { SwarmCanvas } from '../components/SwarmCanvas';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';

const ONBOARDING_HIGHLIGHTS = [
  {
    icon: FolderKanban,
    tone: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400',
    title: 'Structured Project Workspaces',
    description: 'Create projects with custom keys, Kanban boards, and clear ownership.',
  },
  {
    icon: Users,
    tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400',
    title: 'Seamless Team Collaboration',
    description: 'Invite teammates with Owner, Manager, Developer, or Viewer permissions.',
  },
  {
    icon: Sparkles,
    tone: 'bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400',
    title: 'Instant Delivery Visibility',
    description: 'Monitor trends, upcoming deadlines, activity timelines, and health scores.',
  },
];

const SHOWCASE_AVATARS = [
  { name: 'Chandrama Yadav', avatarId: 'chandrama' },
  { name: 'Anish', avatarId: 'anish' },
  { name: 'Anshu', avatarId: 'anshu' },
  { name: 'Suraj', avatarId: 'suraj' },
  { name: 'Riyansh', avatarId: 'riyansh' },
];

export function RegisterPage() {
  const { register: registerAccount } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    watch,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', password: '' },
  });

  const passwordValue = watch('password') ?? '';
  const passwordChecks = [
    { label: '8+ chars', met: passwordValue.length >= 8 },
    { label: 'A–Z', met: /[A-Z]/.test(passwordValue) },
    { label: 'a–z', met: /[a-z]/.test(passwordValue) },
    { label: '0–9', met: /[0-9]/.test(passwordValue) },
  ];

  const onSubmit = async (data: RegisterInput) => {
    setServerError(null);
    try {
      await registerAccount(data);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setServerError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to create account. Please try again.',
      );
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col justify-center overflow-hidden bg-gradient-to-br from-slate-50 via-white to-indigo-50/70 px-4 py-10 dark:from-slate-950 dark:via-slate-950 dark:to-indigo-950/30 sm:px-6 lg:px-8">
      <SwarmCanvas
        className="absolute inset-0 h-full w-full"
        density="normal"
        tone={theme === 'dark' ? 'dark' : 'light'}
      />

      <div className="absolute right-4 top-4 z-20 sm:right-6 sm:top-6">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white/90 px-3 text-xs font-medium text-slate-700 shadow-sm backdrop-blur-sm transition-colors hover:border-slate-300 hover:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-900/90 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          {theme === 'light' ? (
            <>
              <Moon className="h-3.5 w-3.5 text-slate-500" />
              <span>Dark</span>
            </>
          ) : (
            <>
              <Sun className="h-3.5 w-3.5 text-amber-400" />
              <span>Light</span>
            </>
          )}
        </button>
      </div>

      <div className="relative z-10 mx-auto grid w-full max-w-5xl grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
        <section className="hidden space-y-6 lg:col-span-7 lg:block">
          <div className="inline-flex items-center gap-3">
            <img
              src="https://www.frigga.cloud/frigga-logo-blue-full-cropped.svg"
              alt="Frigga"
              className="h-7 w-auto select-none object-contain dark:brightness-110"
            />
            <span className="rounded-full border border-indigo-200/80 bg-indigo-50/90 px-2.5 py-0.5 text-[11px] font-semibold tracking-tight text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300">
              DevFlow Workspace
            </span>
          </div>

          <div className="space-y-3">
            <h2 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white xl:text-4xl">
              Launch your engineering workspace in seconds.
            </h2>
            <p className="max-w-xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Set up your account to organize software projects, coordinate team execution, and
              deliver on schedule with transparent analytics.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3">
            {ONBOARDING_HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3.5 rounded-xl border border-slate-200/80 bg-white/80 p-3.5 shadow-sm backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md dark:border-slate-800/90 dark:bg-slate-900/75 dark:hover:border-indigo-500/40"
                >
                  <span className={`mt-0.5 shrink-0 rounded-lg p-2 ${item.tone}`}>
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {item.title}
                    </h3>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      {item.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-3.5 pt-1">
            <div className="flex -space-x-2">
              {SHOWCASE_AVATARS.map((member) => (
                <Avatar
                  key={member.avatarId}
                  name={member.name}
                  avatarId={member.avatarId}
                  size="sm"
                  showTooltip={false}
                  className="ring-2 ring-white dark:ring-slate-950"
                />
              ))}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Built for{' '}
              <span className="font-medium text-slate-700 dark:text-slate-200">
                high-velocity software delivery teams
              </span>
            </p>
          </div>
        </section>

        <div className="mx-auto w-full max-w-md lg:col-span-5 lg:max-w-none">
          <div className="mb-6 flex flex-col items-center text-center lg:hidden">
            <img
              src="https://www.frigga.cloud/frigga-logo-blue-full-cropped.svg"
              alt="Frigga"
              className="h-7 w-auto select-none object-contain dark:brightness-110"
            />
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white/95 shadow-xl shadow-slate-900/[0.06] backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95 dark:shadow-black/30">
            <div
              aria-hidden="true"
              className="h-1 w-full bg-gradient-to-r from-indigo-500 via-blue-500 to-emerald-500"
            />

            <div className="p-7 sm:p-8">
              <div className="mb-6">
                <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                  Create your DevFlow account
                </h1>
                <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                  Start organizing projects, tasks, and engineering velocity.
                </p>
              </div>

              {serverError && (
                <div
                  role="alert"
                  className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300"
                >
                  {serverError}
                </div>
              )}

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="register-name"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                  >
                    Full name
                  </label>
                  <div className="relative mt-1.5">
                    <User className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      id="register-name"
                      type="text"
                      autoComplete="name"
                      {...register('name')}
                      className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder-slate-400 transition-colors focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      placeholder="Rohan Sharma"
                    />
                  </div>
                  {errors.name && (
                    <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                      {errors.name.message}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="register-email"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                  >
                    Work email
                  </label>
                  <div className="relative mt-1.5">
                    <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      id="register-email"
                      type="email"
                      autoComplete="email"
                      {...register('email')}
                      className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder-slate-400 transition-colors focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      placeholder="rohan@company.in"
                    />
                  </div>
                  {errors.email && (
                    <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                      {errors.email.message}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="register-password"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                  >
                    Password
                  </label>
                  <div className="relative mt-1.5">
                    <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      id="register-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      {...register('password')}
                      className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-10 text-sm text-slate-900 placeholder-slate-400 transition-colors focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      placeholder="Create a strong password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-2 rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {passwordChecks.map((rule) => (
                      <span
                        key={rule.label}
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors ${
                          rule.met
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {rule.met && <Check className="h-3 w-3" />}
                        {rule.label}
                      </span>
                    ))}
                  </div>
                  {errors.password && (
                    <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
                      {errors.password.message}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-indigo-700 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 active:translate-y-0 disabled:opacity-60 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                >
                  <span>{isSubmitting ? 'Creating account...' : 'Create account'}</span>
                  {!isSubmitting && <ArrowRight className="h-4 w-4" />}
                </button>
              </form>

              <div className="mt-6 space-y-4 border-t border-slate-100 pt-5 dark:border-slate-800">
                <p className="text-center text-sm text-slate-600 dark:text-slate-400">
                  Already have an account?{' '}
                  <Link
                    to="/login"
                    className="font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
                  >
                    Sign in
                  </Link>
                </p>
                <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400 dark:text-slate-500">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                  <span>Encrypted bcrypt credentials &amp; HttpOnly sessions</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
