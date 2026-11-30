import { X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import styles from "./authForm.module.css";

export function AuthBrandBar({ closeHref }) {
  return (
    <div className={styles.topbar}>
      <Link href="/" aria-label="Wisen, página inicial" className={styles.brand}>
        <Image src="/logoWisen-simbolo-transparente.png" alt="" width={48} height={48} />
        <span>Wisen</span>
      </Link>
      {closeHref && (
        <Link href={closeHref} aria-label="Fechar" className={styles.close}>
          <X aria-hidden="true" strokeWidth={1.5} />
        </Link>
      )}
    </div>
  );
}
