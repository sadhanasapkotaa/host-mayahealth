import AuthForm from "@/components/auth/auth-form";
export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { mode } = await searchParams;
  return <AuthForm initialMode={mode === "register" ? "register" : "login"} />;
}
