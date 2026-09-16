import { ChangePasswordScreen } from "@/screens/change-password-screen";
import { useRouter } from "expo-router";
export default function ChangePasswordRoute() {
  const router = useRouter();
  return (
    <ChangePasswordScreen
      isForcedChange={false}
      onSuccess={() => router.back()}
    />
  );
}
