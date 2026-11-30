import { useEffect, useState } from 'react';
import type { Cronograma, DiaCron, Item, Tipo } from '../data/model';

// Peças das telas do admin (Montar e Aulas).

export interface Lugar {
  semana: number; // 1, 2, 3…
  dia: number;
  itemId: string;
  tipo: Tipo;
}

// Onde cada aula foi colocada no cronograma.
export function lugares(c: Cronograma): Map<string, Lugar[]> {
  const m = new Map<string, Lugar[]>();
  c.semanas.forEach((s, si) =>
    s.dias.forEach((d, di) =>
      d.itens.forEach((it) => {
        // Um bloco de revisão está em todas as aulas dele.
        const ids = it.tipo === 'revisao' && it.aulaIds?.length ? it.aulaIds : [it.aulaId];
        for (const id of ids) {
          const l = m.get(id) ?? [];
          l.push({ semana: si + 1, dia: di + 1, itemId: it.id, tipo: it.tipo ?? 'teoria' });
          m.set(id, l);
        }
      }),
    ),
  );
  return m;
}

// Tira aulas apagadas dos dias: teoria sai; num bloco, sai só a aula (o bloco some se ficar vazio).
export function tirarAulas(itens: Item[], apagada: (aulaId: string) => boolean): Item[] {
  return itens.flatMap((it) => {
    if (it.tipo === 'revisao' && it.aulaIds?.length) {
      const resto = it.aulaIds.filter((id) => !apagada(id));
      return resto.length ? [{ ...it, aulaIds: resto, aulaId: resto[0] }] : [];
    }
    return apagada(it.aulaId) ? [] : [it];
  });
}

export const rotuloLugar = (l: Lugar) => `S${l.semana}·D${l.dia}${l.tipo === 'revisao' ? ' rev' : ''}`;

export function acharItem(c: Cronograma, itemId: string): { dia: DiaCron; idx: number; item: Item; s: number; d: number } | null {
  for (let s = 0; s < c.semanas.length; s++)
    for (let d = 0; d < c.semanas[s].dias.length; d++) {
      const dia = c.semanas[s].dias[d];
      const idx = dia.itens.findIndex((x) => x.id === itemId);
      if (idx >= 0) return { dia, idx, item: dia.itens[idx], s, d };
    }
  return null;
}

export function acharDia(c: Cronograma, diaId: string): DiaCron | undefined {
  for (const s of c.semanas) for (const d of s.dias) if (d.id === diaId) return d;
  return undefined;
}

// Tira o item de onde está e põe no dia indicado, na posição idx.
export function moverItem(c: Cronograma, itemId: string, diaId: string, idx: number) {
  const de = acharItem(c, itemId);
  const para = acharDia(c, diaId);
  if (!de || !para) return;
  de.dia.itens.splice(de.idx, 1);
  if (de.dia === para && de.idx < idx) idx--;
  para.itens.splice(Math.max(0, Math.min(idx, para.itens.length)), 0, de.item);
}

// "50", "1h", "1h30", "1:30", "90min" -> minutos. null se não der para ler.
export function lerMin(s: string): number | null {
  const t = s.trim().toLowerCase().replace(/\s+/g, '');
  if (!t) return null;
  let m = /^(\d+)(?:min|m)?$/.exec(t);
  if (m) return +m[1];
  m = /^(\d+)[h:](\d{1,2})?(?:min|m)?$/.exec(t);
  if (m) return +m[1] * 60 + (m[2] ? +m[2] : 0);
  return null;
}

// Campo de texto que só grava ao sair do campo ou apertar Enter,
// para não virar um commit por tecla.
export function CampoTexto({
  valor,
  gravar,
  className = 'campo campo-largo',
  placeholder,
  rotulo,
  style,
}: {
  valor: string;
  gravar: (v: string) => void;
  className?: string;
  placeholder?: string;
  rotulo: string;
  style?: React.CSSProperties;
}) {
  const [v, setV] = useState(valor);
  useEffect(() => setV(valor), [valor]);
  const fim = () => {
    if (v !== valor) gravar(v);
  };
  return (
    <input
      className={className}
      aria-label={rotulo}
      placeholder={placeholder}
      value={v}
      style={style}
      onChange={(e) => setV(e.target.value)}
      onBlur={fim}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
        if (e.key === 'Escape') {
          setV(valor);
          setTimeout(() => (e.target as HTMLInputElement).blur());
        }
      }}
    />
  );
}

// Minutos: aceita "1h30", grava número; vazio volta ao padrão (null).
export function CampoMin({ valor, padrao, gravar, rotulo }: { valor: number | null; padrao?: number; gravar: (v: number | null) => void; rotulo: string }) {
  const fmt = (n: number | null | undefined) => (n == null ? '' : String(n));
  const [v, setV] = useState(fmt(valor));
  const [erro, setErro] = useState(false);
  useEffect(() => setV(fmt(valor)), [valor]);
  const fim = () => {
    if (v.trim() === '') {
      setErro(false);
      if (valor !== null && padrao !== undefined) gravar(null);
      else setV(fmt(valor));
      return;
    }
    const n = lerMin(v);
    if (n === null || n <= 0 || n > 24 * 60) return setErro(true);
    setErro(false);
    setV(String(n));
    if (n !== valor) gravar(n);
  };
  return (
    <input
      className="campo"
      inputMode="numeric"
      aria-label={rotulo}
      aria-invalid={erro || undefined}
      placeholder={padrao !== undefined ? String(padrao) : 'min'}
      value={v}
      style={erro ? { borderBottomColor: 'var(--erro)' } : undefined}
      onChange={(e) => setV(e.target.value)}
      onBlur={fim}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
    />
  );
}
