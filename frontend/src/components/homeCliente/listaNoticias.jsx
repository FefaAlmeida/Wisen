"use client";

import { useState } from "react";
import CardNoticia from "./cardNoticia";

const categorias = new Map([
  ["Economia", "economia"],
  ["Meio ambiente", "ambiente"],
  ["Tecnologia", "tecnologia"],
]);

// Fotografias do Unsplash, armazenadas localmente como WebP.
const capas = [
  "economia-arquitetura",
  "economia-cambio",
  "economia-comercio",
  "economia-edificios",
  "economia-escritorio",
  "economia-financas",
  "economia-graficos",
  "economia-logistica",
  "economia-mercado",
  "economia-negocios",
  "economia-porto",
  "economia-refinaria",
  "ambiente-campo",
  "ambiente-energia",
  "ambiente-floresta",
  "ambiente-lago",
  "ambiente-montanhas",
  "ambiente-oceano",
  "tecnologia-celular",
  "tecnologia-circuito",
  "tecnologia-eletronica",
  "tecnologia-laboratorio",
  "tecnologia-programacao",
  "tecnologia-servidores",
  "geral-cidade",
  "geral-construcao",
  "geral-pesquisa",
  "geral-reuniao",
  "geral-rua",
  "geral-transporte",
];

function embaralharCapas() {
  const ordem = [...capas];
  for (let i = ordem.length - 1; i > 0; i -= 1) {
    const sorteado = Math.floor(Math.random() * (i + 1));
    [ordem[i], ordem[sorteado]] = [ordem[sorteado], ordem[i]];
  }
  return ordem;
}

export default function ListaNoticias({ items, onDismiss, className }) {
  const [ordem] = useState(embaralharCapas);
  const disponiveis = [...ordem];

  return (
    <div className={className}>
      {items.map((item) => {
        let imagem = item.image;
        if (!imagem) {
          if (!disponiveis.length) disponiveis.push(...ordem);

          const categoria = categorias.get(item.topics?.[0]) ?? "geral";
          let indice = disponiveis.findIndex((capa) => capa.startsWith(`${categoria}-`));
          if (indice < 0) indice = disponiveis.findIndex((capa) => capa.startsWith("geral-"));

          const [capa] = disponiveis.splice(Math.max(indice, 0), 1);
          imagem = `/noticias/${capa}.webp`;
        }
        return <CardNoticia key={item.id} item={item} imagem={imagem} onDismiss={onDismiss} />;
      })}
    </div>
  );
}
