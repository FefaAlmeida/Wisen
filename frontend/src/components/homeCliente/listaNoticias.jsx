"use client";

import { useState } from "react";
import { capasNoticias, embaralharCapas, escolherCapasNoticias } from "@/lib/capas-noticias";
import CardNoticia from "./cardNoticia";

export default function ListaNoticias({ items, onDismiss, className }) {
  const [ordem] = useState(() => (onDismiss ? embaralharCapas() : capasNoticias));
  const imagens = escolherCapasNoticias(items, ordem);

  return (
    <div className={className}>
      {items.map((item, index) => (
        <CardNoticia key={item.id} item={item} imagem={imagens[index]} onDismiss={onDismiss} />
      ))}
    </div>
  );
}
