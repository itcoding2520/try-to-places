import { login } from "./actions";

type LoginPageProps = {
  searchParams: Promise<{
    error?: string | string[];
  }>;
};

export default async function LoginPage({
  searchParams,
}: LoginPageProps) {
  const { error } = await searchParams;

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <form
        action={login}
        className="flex w-full max-w-sm flex-col gap-4 rounded-xl border p-6"
      >
        <h1 className="text-2xl font-semibold">Quán để dành</h1>

        <label className="flex flex-col gap-2">
          Email
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
            className="rounded-md border px-3 py-2"
          />
        </label>

        <label className="flex flex-col gap-2">
          Mật khẩu
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className="rounded-md border px-3 py-2"
          />
        </label>

        {error === "invalid" && (
          <p role="alert" className="text-sm text-red-600">
            Email hoặc mật khẩu không đúng.
          </p>
        )}

        <button
          type="submit"
          className="rounded-md bg-black px-4 py-2 text-white"
        >
          Đăng nhập
        </button>
      </form>
    </main>
  );
}