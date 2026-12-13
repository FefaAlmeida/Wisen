import FormularioAuth from "@/components/formularioAuth";
import styles from "./authForm.module.css";

export function AuthBackdrop({ children }) {
  return (
    <div className="relative isolate min-h-svh overflow-hidden font-[family-name:var(--font-geist-sans)]">
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-20 bg-cover bg-[position:center_top] bg-no-repeat"
        style={{ backgroundImage: "url('/globoWisen-original-hd.png')" }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-gradient-to-r from-wisen-banner-start/90 via-wisen-banner-start/65 to-wisen-banner-start/60"
      />
      <main
        className={`${styles.authMain} flex min-h-svh items-center justify-center px-4 py-6 sm:px-8 sm:py-10`}
      >
        {children}
      </main>
    </div>
  );
}

export default function AuthScreen({
  action = null,
  token = "",
  onboarding = false,
  planoInicial,
}) {
  return (
    <AuthBackdrop>
      <FormularioAuth
        key={`${action}:${token}:${planoInicial ?? ""}`}
        glass
        initialAction={action}
        resetToken={token}
        initialOnboarding={onboarding}
        planoInicial={planoInicial}
      />
    </AuthBackdrop>
  );
}
