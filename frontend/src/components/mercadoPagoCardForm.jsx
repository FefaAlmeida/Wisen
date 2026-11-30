"use client";

import { useEffect, useId, useRef, useState } from "react";
import styles from "./authForm.module.css";

const fields = [
  { id: "cardNumber", label: "Número do cartão", placeholder: "0000 0000 0000 0000" },
  { id: "expirationDate", label: "Validade", placeholder: "MM/AA" },
  { id: "securityCode", label: "CVV", placeholder: "000" },
];
const timeoutMs = 12000;
let sdkRequest;

function loadMercadoPago() {
  if (window.MercadoPago) return Promise.resolve(window.MercadoPago);
  sdkRequest ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://sdk.mercadopago.com/js/v2";
    script.async = true;

    const fail = () => {
      clearTimeout(timeout);
      script.remove();
      reject(new Error("O Mercado Pago não carregou."));
    };
    const timeout = setTimeout(fail, timeoutMs);
    script.onload = () => {
      if (!window.MercadoPago) return fail();
      clearTimeout(timeout);
      resolve(window.MercadoPago);
    };
    script.onerror = fail;
    document.head.append(script);
  }).catch((error) => {
    sdkRequest = undefined;
    throw error;
  });
  return sdkRequest;
}

function LoadFeedback({ status, loading, failure, retry }) {
  if (status === "loading")
    return (
      <p className={styles.checkoutLoading} role="status">
        {loading}
      </p>
    );
  if (status === "error")
    return (
      <div className={styles.paymentError}>
        <p role="alert">{failure}</p>
        <button className={styles.checkoutRetry} type="button" onClick={retry}>
          Tentar novamente
        </button>
      </div>
    );
  return null;
}

export function MercadoPagoCardForm({
  id,
  publicKey,
  busy,
  onBusyChange,
  onReadyChange,
  onFocusedFieldChange,
  onToken,
  submitError,
}) {
  const prefix = useId();
  const [client, setClient] = useState(null);
  const [cardAttempt, retryCard] = useState(0);
  const [documentAttempt, retryDocuments] = useState(0);
  const [cardStatus, setCardStatus] = useState("loading");
  const [documentStatus, setDocumentStatus] = useState("loading");
  const [documents, setDocuments] = useState([]);
  const [error, setError] = useState("");
  const processing = useRef(false);
  const activeClient = useRef(null);
  const readyToSubmit = cardStatus === "ready" && documentStatus === "ready";

  useEffect(() => {
    onReadyChange(readyToSubmit);
    return () => onReadyChange(false);
  }, [onReadyChange, readyToSubmit]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: cardAttempt solicita a remontagem dos iframes.
  useEffect(() => {
    const controller = new AbortController();
    const mounts = [];
    const readyFields = new Set();
    let focusedField;
    let blurTimer;
    let timeout;
    setCardStatus("loading");
    setClient(null);
    onFocusedFieldChange(null);

    async function mountFields() {
      try {
        const MercadoPago = await loadMercadoPago();
        if (controller.signal.aborted) return;

        const payment = new MercadoPago(publicKey, { locale: "pt-BR" });
        activeClient.current = payment;
        setClient(payment);
        timeout = setTimeout(() => setCardStatus("error"), timeoutMs);
        for (const field of fields) {
          const secureField = payment.fields.create(field.id, {
            placeholder: field.placeholder,
            srLabel: field.label,
            ariaRequired: true,
            style: { fontSize: "16px", color: "#101a40" },
          });
          mounts.push(secureField);
          secureField.on("ready", () => {
            if (controller.signal.aborted) return;
            readyFields.add(field.id);
            if (readyFields.size !== fields.length) return;
            clearTimeout(timeout);
            setCardStatus("ready");
          });
          secureField.on("focus", () => {
            if (controller.signal.aborted) return;
            clearTimeout(blurTimer);
            focusedField = field.id;
            onFocusedFieldChange(field.id);
          });
          secureField.on("blur", () => {
            if (controller.signal.aborted || focusedField !== field.id) return;
            clearTimeout(blurTimer);
            // O SDK pode enviar blur e focus em mensagens separadas.
            blurTimer = setTimeout(() => onFocusedFieldChange(null), 80);
          });
          secureField.mount(`${prefix}-${field.id}`);
        }
      } catch {
        clearTimeout(timeout);
        if (!controller.signal.aborted) setCardStatus("error");
      }
    }

    void mountFields();

    return () => {
      controller.abort();
      clearTimeout(timeout);
      clearTimeout(blurTimer);
      activeClient.current = null;
      for (const field of mounts) field.unmount();
    };
  }, [cardAttempt, onFocusedFieldChange, prefix, publicKey]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: documentAttempt repete só a consulta de documentos.
  useEffect(() => {
    if (!client) return;
    const controller = new AbortController();
    setDocumentStatus("loading");
    const timeout = setTimeout(() => {
      controller.abort();
      setDocumentStatus("error");
    }, timeoutMs);

    async function loadDocuments() {
      try {
        const types = await client.getIdentificationTypes();
        if (controller.signal.aborted) return;
        if (!Array.isArray(types) || !types.length) {
          setDocumentStatus("error");
          return;
        }
        setDocuments(types);
        setDocumentStatus("ready");
      } catch {
        if (!controller.signal.aborted) setDocumentStatus("error");
      } finally {
        clearTimeout(timeout);
      }
    }

    void loadDocuments();
    return () => {
      controller.abort();
      clearTimeout(timeout);
    };
  }, [client, documentAttempt]);

  async function submit(event) {
    event.preventDefault();
    if (processing.current || busy || !client || !readyToSubmit) return;
    processing.current = true;
    onBusyChange(true);
    setError("");
    const data = new FormData(event.currentTarget);
    try {
      const token = await client.fields.createCardToken({
        cardholderName: String(data.get("holder")).trim(),
        identificationType: String(data.get("documentType")),
        identificationNumber: String(data.get("documentNumber")).replace(/\D/g, ""),
      });
      if (activeClient.current !== client) return;
      if (!token?.id) throw new Error("Token indisponível");
      await onToken(token.id);
    } catch {
      setError("Confira os dados do cartão e do titular e tente novamente.");
    } finally {
      processing.current = false;
      onBusyChange(false);
    }
  }

  function field(index) {
    const item = fields[index];
    return (
      <div className={styles.checkoutField}>
        <span>{item.label}</span>
        <div id={`${prefix}-${item.id}`} className={styles.secureCardField} inert={busy} />
      </div>
    );
  }

  return (
    <form id={id} onSubmit={submit} className={styles.cardPaymentForm}>
      <fieldset disabled={busy} className="grid min-w-0 gap-3">
        {field(0)}
        <div className="grid min-w-0 grid-cols-2 gap-3">
          {field(1)}
          {field(2)}
        </div>
        <LoadFeedback
          status={cardStatus}
          loading="Carregando os campos do cartão."
          failure="Os campos do cartão não carregaram."
          retry={() => retryCard((attempt) => attempt + 1)}
        />
        <label className={styles.checkoutField}>
          Nome do titular
          <input name="holder" autoComplete="cc-name" required minLength={2} maxLength={100} />
        </label>
        <div className="grid min-w-0 grid-cols-[minmax(5rem,0.55fr)_minmax(0,1.45fr)] items-end gap-3">
          <label className={styles.checkoutField}>
            Documento
            <select name="documentType" required disabled={documentStatus !== "ready"}>
              {documents.length === 0 && (
                <option value="">
                  {documentStatus === "error" ? "Indisponível" : "Carregando…"}
                </option>
              )}
              {documents.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.checkoutField}>
            Número do documento
            <input
              name="documentNumber"
              inputMode="numeric"
              required
              minLength={5}
              maxLength={24}
            />
          </label>
        </div>
        {client && (
          <LoadFeedback
            status={documentStatus}
            loading="Carregando os tipos de documento."
            failure="Não foi possível carregar os tipos de documento."
            retry={() => retryDocuments((attempt) => attempt + 1)}
          />
        )}
      </fieldset>
      {(error || submitError) && (
        <p role="alert" className={styles.paymentError}>
          {error || submitError}
        </p>
      )}
    </form>
  );
}
