// Contas do Montar (admin): carga de cada dia, régua de aulas por matéria,
// revisões que já cobrem cada aula e sugestões de onde cabe uma revisão.
import type { Cronograma, DiaCron, Item, Materia } from './model';
import { normalizar } from './model';
import type { RefAula } from './montar';
import { aulasDoItem, faixas, ordenarRefs, siglaDe, tempos } from './montar';

export const META_PADRAO = 120;
export const metaDia = (c: Cronograma) => c.metaDiaMin ?? META_PADRAO;

export interface Carga { t: number; r: number; q: number; total: number }

export function cargaDia(dia: DiaCron, idx: Map<string, RefAula>): Carga {
  const c = { t: 0, r: 0, q: 0, total: 0 };
  for (const it of dia.itens) {
    const x = tempos(it, idx);
    c.t += x.t; c.r += x.r; c.q += x.q;
  }
  c.total = c.t + c.r + c.q;
  return c;
}

// Todos os dias do cronograma em sequência: g = posição no cronograma inteiro.
export interface DiaG { s: number; d: number; g: number; dia: DiaCron }
export function diasEmOrdem(c: Cronograma): DiaG[] {
  const out: DiaG[] = [];
  c.semanas.forEach((sem, s) => sem.dias.forEach((dia, d) => out.push({ s, d, g: out.length, dia })));
  return out;
}

// Para cada aula: onde ela entrou como teoria pela primeira vez e em que dias tem revisão.
export interface Situacao { teoria: DiaG | null; revisoes: DiaG[] }
export function situacoes(c: Cronograma, idx: Map<string, RefAula>): Map<string, Situacao> {
  const m = new Map<string, Situacao>();
  const de = (id: string) => { let x = m.get(id); if (!x) { x = { teoria: null, revisoes: [] }; m.set(id, x); } return x; };
  for (const dg of diasEmOrdem(c))
    for (const it of dg.dia.itens) {
      if (it.tipo === 'revisao') for (const r of aulasDoItem(it, idx)) de(r.aula.id).revisoes.push(dg);
      else if (idx.has(it.aulaId)) { const x = de(it.aulaId); if (!x.teoria) x.teoria = dg; }
    }
  return m;
}

export type EstadoRegua = 'antes' | 'sem' | 'aqui' | 'depois' | 'fora';
export function estadoNaRegua(sit: Situacao | undefined, s: number, diaId: string | null): EstadoRegua {
  const t = sit?.teoria;
  if (!t) return 'fora';
  if (t.s < s) return 'antes';
  if (t.s > s) return 'depois';
  return t.dia.id === diaId ? 'aqui' : 'sem';
}

// Resumo de uma matéria numa semana.
export interface ResumoMateria { materia: Materia; aulas: number; min: number; revisadas: number; blocosQ: number; comLink: number }
export function resumoSemana(c: Cronograma, s: number, idx: Map<string, RefAula>): ResumoMateria[] {
  const sit = situacoes(c, idx);
  const sem = c.semanas[s];
  return c.materias.map((materia) => {
    const r: ResumoMateria = { materia, aulas: 0, min: 0, revisadas: 0, blocosQ: 0, comLink: 0 };
    for (const dia of sem?.dias ?? [])
      for (const it of dia.itens) {
        const ref = idx.get(it.aulaId);
        if (it.tipo !== 'revisao') {
          if (ref?.materia.id !== materia.id) continue;
          r.aulas++;
          r.min += tempos(it, idx).t;
          if (sit.get(it.aulaId)?.revisoes.length) r.revisadas++;
        } else if ((it.modo === 'q' || it.modo === 'rq') && aulasDoItem(it, idx).some((x) => x.materia.id === materia.id)) {
          r.blocosQ++;
          if (it.links?.length) r.comLink++;
        }
      }
    return r;
  });
}

// Onde cabe uma revisão: aulas de 1, 7 ou 30 dias antes que ainda não têm
// essa revisão, quando sobra tempo no dia. Só sugere; o admin decide.
export interface Sugestao { aulaIds: string[]; faixa: string; motivo: string; min: number }
const INTERVALOS: [number, string][] = [[1, 'do dia anterior'], [7, '7 dias depois'], [30, '30 dias depois']];
export function sugestaoRevisao(c: Cronograma, idx: Map<string, RefAula>, diaId: string, taxa = 0.25): Sugestao | null {
  const dias = diasEmOrdem(c);
  const aqui = dias.find((x) => x.dia.id === diaId);
  if (!aqui) return null;
  const folga = metaDia(c) - cargaDia(aqui.dia, idx).total;
  if (folga < 5) return null;
  const sit = situacoes(c, idx);
  for (const [k, [gap, motivo]] of INTERVALOS.entries()) {
    const antes = dias[aqui.g - gap];
    if (!antes) continue;
    const refs = antes.dia.itens
      .filter((it) => it.tipo !== 'revisao' && idx.has(it.aulaId))
      .filter((it) => {
        const x = sit.get(it.aulaId);
        // Ainda não tem a k-ésima revisão e nenhuma já marcada daqui em diante.
        return !!x && x.revisoes.length <= k && !x.revisoes.some((r) => r.g >= aqui.g);
      })
      .map((it) => idx.get(it.aulaId)!);
    if (!refs.length) continue;
    const min = Math.max(5, Math.round(refs.reduce((t, r) => t + r.aula.min, 0) * taxa));
    if (min > folga + 5) continue;
    return { aulaIds: refs.map((r) => r.aula.id), faixa: faixas(ordenarRefs(refs, idx)), motivo, min };
  }
  return null;
}

// Aulas que podem entrar num bloco deste dia: as que já entraram como teoria até ele.
export interface Candidata { ref: RefAula; onde: DiaG; revisoes: number }
export function candidatasBloco(c: Cronograma, idx: Map<string, RefAula>, diaId: string): Candidata[] {
  const dias = diasEmOrdem(c);
  const aqui = dias.find((x) => x.dia.id === diaId);
  if (!aqui) return [];
  const sit = situacoes(c, idx);
  const out: Candidata[] = [];
  const vistas = new Set<string>();
  for (const dg of dias.slice(0, aqui.g + 1))
    for (const it of dg.dia.itens) {
      if (it.tipo === 'revisao' || vistas.has(it.aulaId)) continue;
      const ref = idx.get(it.aulaId);
      if (!ref) continue;
      vistas.add(it.aulaId);
      out.push({ ref, onde: dg, revisoes: sit.get(it.aulaId)?.revisoes.length ?? 0 });
    }
  return out;
}

// Atalhos para marcar aulas do mesmo assunto: "Windows 11 · NI 01–05".
// Agrupa pelo começo do título, sem "Aula 01", "Parte 02", números e algarismos romanos.
const RUIDO = new Set(['AULA', 'AULAS', 'PARTE', 'PARTES', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'DE', 'DA', 'DO', 'E', 'A', 'O']);
export function chaveAssunto(titulo: string): string {
  const ws = normalizar(titulo.replace(/\[[^\]]*\]/g, ' ')).split(' ').filter((w) => w && !RUIDO.has(w) && !/^\d+$/.test(w));
  return ws.slice(0, 2).join(' ');
}
export interface Atalho { rotulo: string; aulaIds: string[] }
export function atalhosBloco(cands: Candidata[], diaG: number, idx: Map<string, RefAula>): Atalho[] {
  const out: Atalho[] = [];
  const ontem = cands.filter((x) => x.onde.g === diaG - 1);
  if (ontem.length) out.push({ rotulo: `Dia anterior · ${faixas(ordenarRefs(ontem.map((x) => x.ref), idx))}`, aulaIds: ontem.map((x) => x.ref.aula.id) });
  const grupos = new Map<string, Candidata[]>();
  for (const x of cands) {
    if (diaG - x.onde.g > 14) continue; // só o que é recente
    const k = `${x.ref.materia.id}|${chaveAssunto(x.ref.aula.titulo)}`;
    if (!k.split('|')[1]) continue;
    grupos.set(k, [...(grupos.get(k) ?? []), x]);
  }
  for (const [k, xs] of grupos) {
    if (xs.length < 2) continue;
    const nome = k.split('|')[1].toLowerCase().replace(/^./, (l) => l.toUpperCase());
    out.push({ rotulo: `${nome} · ${faixas(ordenarRefs(xs.map((x) => x.ref), idx))}`, aulaIds: xs.map((x) => x.ref.aula.id) });
  }
  return out.slice(0, 6);
}

export const siglaRef = (r: RefAula) => `${siglaDe(r.materia)} ${String(r.n).padStart(2, '0')}`;
export type { Item };
