import Image from "next/image";
import styles from "./depoimentosLanding.module.css";

const relatos = [
  {
    nome: "Marina Campos",
    perfil: "Liderança de equipe",
    avatar: "/depoimentos/marina.webp",
    texto:
      "O Wisen transforma assuntos complexos em algo claro e acessível. Com ele, consigo entender melhor temas importantes e tomar decisões com mais confiança.",
  },
  {
    nome: "Felipe Nogueira",
    perfil: "Profissional especialista",
    avatar: "/depoimentos/felipe.webp",
    texto:
      "A plataforma me ajuda a organizar ideias, conectar conteúdos e aprender de forma muito mais leve. O jeito como os temas são apresentados faz toda a diferença.",
  },
  {
    nome: "Camila Duarte",
    perfil: "Analista",
    avatar: "/depoimentos/camila.webp",
    texto:
      "Desde o início, o Wisen me deu uma visão muito mais clara do que estou aprendendo. É simples, inteligente e extremamente útil no dia a dia.",
  },
];

export function DepoimentosLanding() {
  return (
    <section
      id="depoimentos"
      aria-labelledby="relatos-titulo"
      className="scroll-mt-24 text-wisen-titulo"
    >
      <h2
        id="relatos-titulo"
        className="text-center text-[clamp(2rem,3.6vw,3rem)] font-bold leading-[1.12] tracking-[-0.04em]"
      >
        O Wisen na sua{" "}
        <span className="whitespace-nowrap underline [text-decoration-skip-ink:none] decoration-wisen-destaque decoration-[0.14em] underline-offset-[0.12em]">
          rotina.
        </span>
      </h2>

      <div className={`grid gap-x-4 md:grid-cols-3 ${styles.cards}`}>
        {relatos.map(({ nome, perfil, avatar, texto }) => (
          <figure
            key={nome}
            className={`relative flex min-w-0 flex-col rounded-2xl border border-wisen-borda bg-white px-5 pb-5 text-center lg:px-7 lg:pb-7 ${styles.card}`}
          >
            <Image
              src={avatar}
              alt=""
              width={76}
              height={76}
              unoptimized
              className="absolute top-0 left-1/2 size-[76px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#E8E191] object-cover ring-4 ring-white"
            />
            <blockquote className="grow text-base leading-relaxed text-wisen-texto-forte">
              <p>“{texto}”</p>
            </blockquote>
            <figcaption className="mt-5 border-t border-wisen-borda pt-4">
              <p className="text-sm font-bold">{nome}</p>
              <p className="mt-1 text-sm text-wisen-texto-forte">{perfil}</p>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
