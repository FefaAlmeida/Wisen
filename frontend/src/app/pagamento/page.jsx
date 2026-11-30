import { AuthBackdrop } from "@/components/authScreen";
import { CheckoutPlanos } from "@/components/checkoutPlanos";
import { obterPlano } from "@/lib/planos";

export const metadata = {
  title: "Pagamento | Wisen",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

export default async function Pagamento({ searchParams }) {
  const { from, next, plan, step } = await searchParams;
  const requestedPlan = obterPlano(plan);
  const signup = from === "signup";
  const onboarding = new URLSearchParams();
  if (typeof next === "string") onboarding.set("next", next);
  const exitHref = signup
    ? `/onboarding${onboarding.size ? `?${onboarding}` : ""}`
    : "/paginaPerfil";
  return (
    <AuthBackdrop>
      <CheckoutPlanos
        planoInicial={requestedPlan?.preco ? requestedPlan.id : undefined}
        chooseFirst={step === "plans"}
        exitHref={exitHref}
        signup={signup}
      />
    </AuthBackdrop>
  );
}
