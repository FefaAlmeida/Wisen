"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import styles from "./authForm.module.css";

export function CheckoutPixForm({ id, busy, onSubmit, error }) {
  const [cpf, setCpf] = useState("");
  return (
    <form
      id={id}
      className="grid max-w-sm gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy && cpf.length === 11) void onSubmit(cpf);
      }}
    >
      <label htmlFor={`${id}-cpf`} className="text-sm font-semibold">
        CPF de quem vai pagar
      </label>
      <input
        id={`${id}-cpf`}
        name="cpf"
        inputMode="numeric"
        pattern="[0-9]{11}"
        value={cpf}
        onChange={(event) => setCpf(event.target.value.replace(/\D/g, "").slice(0, 11))}
        placeholder="11 dígitos"
        disabled={busy}
        required
        className="h-12 min-w-0 rounded-lg border border-white/30 bg-white px-3 text-base text-wisen-titulo"
      />
      <p className="text-sm leading-relaxed text-[#C2CCDA]">
        Depois de gerar o Pix, pague pelo app do seu banco.
      </p>
      {error && (
        <p role="alert" className={styles.paymentError}>
          {error}
        </p>
      )}
    </form>
  );
}

const expirationFormat = new Intl.DateTimeFormat("pt-BR", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Sao_Paulo",
});

export function CheckoutPixCode({ pix }) {
  const [copyStatus, setCopyStatus] = useState("");
  const code = useRef(null);
  const [expired, setExpired] = useState(false);
  const expiry = Date.parse(pix.expiresAt);

  useEffect(() => {
    if (!Number.isFinite(expiry)) return;
    const timer = setTimeout(() => setExpired(true), Math.max(0, expiry - Date.now()));
    return () => clearTimeout(timer);
  }, [expiry]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(pix.code);
      setCopyStatus("Código copiado");
    } catch {
      code.current?.focus();
      code.current?.select();
      setCopyStatus("Código selecionado para copiar.");
    }
  }

  if (expired) {
    return (
      <p role="status" className="text-sm text-[#C2CCDA]">
        O código venceu. Aguarde a confirmação do status para gerar outro Pix.
      </p>
    );
  }

  return (
    <div className="grid max-w-sm gap-3">
      <p className="text-sm leading-relaxed text-[#C2CCDA]">
        Escaneie o QR Code ou cole o código no app do seu banco.
      </p>
      {/* biome-ignore lint/performance/noImgElement: imagem PNG do pagamento já vem codificada. */}
      <img
        src={`data:image/png;base64,${pix.image}`}
        alt="QR Code para pagar com Pix"
        width="176"
        height="176"
        className="aspect-square rounded-lg bg-white p-2"
      />
      <label className="grid min-w-0 gap-1 text-sm">
        Pix Copia e Cola
        <input
          ref={code}
          readOnly
          value={pix.code}
          className="h-11 w-full rounded-lg border border-white/30 bg-white px-3 text-wisen-titulo"
        />
      </label>
      <button type="button" onClick={copy} className={styles.paymentAction}>
        {copyStatus === "Código copiado" ? "Código copiado" : "Copiar código Pix"}
        {copyStatus === "Código copiado" ? <Check size={16} /> : <Copy size={16} />}
      </button>
      <p className="sr-only" role="status">
        {copyStatus}
      </p>
      {Number.isFinite(expiry) && (
        <p className="text-sm text-[#C2CCDA]">
          Pix válido até <time dateTime={pix.expiresAt}>{expirationFormat.format(expiry)}</time>{" "}
          (Brasília).
        </p>
      )}
    </div>
  );
}
