import { Nfc } from "lucide-react";
import Image from "next/image";
import styles from "./checkoutCardPreview.module.css";

export function CheckoutCardPreview({ focusedField }) {
  const back = focusedField === "expirationDate" || focusedField === "securityCode";
  return (
    <div className={styles.preview} data-card-preview={back ? "back" : "front"} aria-hidden="true">
      <div className={styles.card}>
        <div className={`${styles.face} ${styles.front}`}>
          <div className={styles.brand}>
            <Image src="/logoWisen-simbolo-transparente.png" alt="" width={28} height={28} />
            <span>Wisen</span>
          </div>
          <div className={styles.chipRow}>
            <span className={styles.chip} />
            <Nfc size={18} strokeWidth={1.5} />
          </div>
          <span className={styles.number}>•••• &nbsp;•••• &nbsp;•••• &nbsp;••••</span>
          <span className={styles.holder}>Nome do titular</span>
        </div>
        <div className={`${styles.face} ${styles.back}`}>
          <div className={styles.stripe} />
          <div className={styles.details}>
            <div className={styles.detail} data-active={focusedField === "expirationDate"}>
              <span>Validade</span>
              <strong>MM/AA</strong>
            </div>
            <div className={styles.detail} data-active={focusedField === "securityCode"}>
              <span>CVV</span>
              <strong>•••</strong>
            </div>
          </div>
          <span className={styles.backBrand}>Wisen</span>
        </div>
      </div>
    </div>
  );
}
