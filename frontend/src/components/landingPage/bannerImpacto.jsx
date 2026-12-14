import { ArrowDown } from "lucide-react";
import styles from "./bannerImpacto.module.css";

export function BannerImpacto() {
  return (
    <div className={styles.conteudo}>
      <h2 id="impacto-titulo" className={styles.titulo}>
        <span>A notícia passa.</span>
        <em>O entendimento fica.</em>
      </h2>
      <a href="#funcionalidades" className={styles.link}>
        Ver como funciona <ArrowDown size={18} aria-hidden="true" />
      </a>
    </div>
  );
}
