import AuthScreen from "@/components/authScreen";
import { obterPlano } from "@/lib/planos";

export const metadata = {
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

export default async function AuthPage({ searchParams }) {
  const params = await searchParams;
  const action = ["forgot", "reset"].includes(params?.action) ? params.action : null;
  const token = typeof params?.token === "string" ? params.token : "";
  const planoInicial = obterPlano(params?.plan)?.id;
  return <AuthScreen action={action} token={token} planoInicial={planoInicial} />;
}
