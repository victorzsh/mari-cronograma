import type { AulaCad, Cronograma, Dados, Item, Materia, ModoBloco, Progresso, Registro, Tarefa } from './model';
import { normalizar } from './model';

export const MARCA = 'MARI';

export function cronogramaVazio(): Cronograma {
  return { versao: 1, atualizadoEm: new Date(0).toISOString(), materias: [], semanas: [] };
}

export function progressoVazio(): Progresso {
  return { versao: 1, atualizadoEm: new Date(0).toISOString(), itens: {}, sessao: null, notas: [] };
}

const VAZIO: Registro = { feita: false, data: null, chEfetivaMin: null, questoes: null, acertos: null };

// "Fisiologia Humana" -> "FH"; "Genética" -> "GE".
export function siglaAuto(nome: string): string {
  const n = normalizar(nome);
  const palavras = n.split(' ').filter((w) => w.length > 2);
  return (palavras.length > 1 ? palavras[0][0] + palavras[1][0] : n.slice(0, 2)) || '??';
}

export interface RefAula {
  materia: Materia;
  aula: AulaCad;
  n: number; // número da aula na matéria (1, 2, 3…)
}

export function indiceAulas(c: { materias: Materia[] }): Map<string, RefAula> {
  const m = new Map<string, RefAula>();
  for (const materia of c.materias) materia.aulas.forEach((aula, i) => m.set(aula.id, { materia, aula, n: i + 1 }));
  return m;
}

export const siglaDe = (m: Materia) => m.sigla || siglaAuto(m.nome);
const pad2 = (n: number) => String(n).padStart(2, '0');

// Aulas de um bloco -> "NI 01–03 · HM 01": seguidas da mesma matéria viram uma faixa.
export function faixas(refs: RefAula[]): string {
  const partes: string[] = [];
  let i = 0;
  while (i < refs.length) {
    let j = i;
    while (j + 1 < refs.length && refs[j + 1].materia.id === refs[i].materia.id && refs[j + 1].n === refs[j].n + 1) j++;
    const ini = refs[i];
    const mesma = i > 0 && refs[i - 1].materia.id === ini.materia.id;
    const nums = j > i ? `${pad2(ini.n)}–${pad2(refs[j].n)}` : pad2(ini.n);
    partes.push(mesma ? nums : `${siglaDe(ini.materia)} ${nums}`);
    i = j + 1;
  }
  return partes.join(' · ').replace(/(\d) · (\d)/g, '$1, $2');
}

// Posição de cada matéria no cronograma (o índice segue a ordem de c.materias).
const ordens = new WeakMap<Map<string, RefAula>, Map<string, number>>();
function ordemMaterias(idx: Map<string, RefAula>): Map<string, number> {
  let o = ordens.get(idx);
  if (!o) {
    o = new Map();
    for (const r of idx.values()) if (!o.has(r.materia.id)) o.set(r.materia.id, o.size);
    ordens.set(idx, o);
  }
  return o;
}

// Aulas na ordem do cronograma: matéria, depois número.
export function ordenarRefs(refs: RefAula[], idx: Map<string, RefAula>): RefAula[] {
  const o = ordemMaterias(idx);
  return [...refs].sort((a, b) => (o.get(a.materia.id) ?? 0) - (o.get(b.materia.id) ?? 0) || a.n - b.n);
}

// As aulas de um item. Um bloco pode ter várias.
export function aulasDoItem(it: Item, idx: Map<string, RefAula>): RefAula[] {
  const ids = it.tipo === 'revisao' && it.aulaIds?.length ? it.aulaIds : [it.aulaId];
  return ordenarRefs(ids.map((id) => idx.get(id)).filter((r): r is RefAula => !!r), idx);
}

export const ehBloco = (it: Item) => it.tipo === 'revisao' && !!it.aulaIds?.length;

// Tempo de um item, separado em teoria, revisão e questões.
export function tempos(it: Item, idx: Map<string, RefAula>): { t: number; r: number; q: number } {
  const aula = idx.get(it.aulaId)?.aula.min ?? 0;
  if (it.tipo !== 'revisao') return { t: it.min ?? aula, r: 0, q: 0 };
  if (!ehBloco(it)) return { t: 0, r: it.min ?? aula, q: 0 };
  const modo = it.modo ?? 'rev';
  return { t: 0, r: modo === 'q' ? 0 : it.min ?? 0, q: modo === 'rev' ? 0 : it.qMin ?? 0 };
}

export const NOME_MODO: Record<ModoBloco, string> = { rev: 'Revisão', q: 'Questões', rq: 'Revisão + questões' };

export function tituloBloco(it: Item, refs: RefAula[]): string {
  if (it.titulo?.trim()) return it.titulo.trim();
  const modo = it.modo ?? 'rev';
  return `${modo === 'q' ? 'Questões de' : modo === 'rq' ? 'Revisão e questões de' : 'Revisão de'} ${faixas(refs)}`;
}

// Cronograma + progresso -> o que as telas usam. Itens de aulas apagadas não aparecem.
export function montar(c: Cronograma | null, p: Progresso): Dados | null {
  if (!c) return null;
  const aulas = indiceAulas(c);
  const tarefas: Tarefa[] = [];
  let ordem = 0;
  c.semanas.forEach((s, si) =>
    s.dias.forEach((dia, di) =>
      dia.itens.forEach((it, ii) => {
        const refs = aulasDoItem(it, aulas);
        const ref = refs[0];
        if (!ref) return;
        const bloco = ehBloco(it);
        const tm = tempos(it, aulas);
        tarefas.push({
          ...VAZIO,
          ...p.itens[it.id],
          key: it.id,
          semana: si + 1,
          dia: di + 1,
          pos: ii + 1,
          ordem: ordem++,
          materiaId: ref.materia.id,
          aulaId: ref.aula.id,
          aulaN: ref.n,
          disciplina: ref.materia.nome,
          sigla: siglaDe(ref.materia),
          descricao: bloco ? tituloBloco(it, refs) : ref.aula.titulo,
          tipo: it.tipo ?? 'teoria',
          chMin: tm.t + tm.r + tm.q,
          dica: bloco ? it.dica : ref.aula.dica,
          links: bloco ? it.links : ref.aula.links,
          aulaIds: refs.map((r) => r.aula.id),
          ...(bloco
            ? {
                bloco: {
                  modo: it.modo ?? 'rev',
                  faixa: faixas(refs),
                  aulas: refs.map((r) => ({ aulaId: r.aula.id, sigla: siglaDe(r.materia), n: r.n, titulo: r.aula.titulo, materia: r.materia.nome })),
                  revMin: tm.r,
                  qMin: tm.q,
                  qMeta: it.qMeta ?? null,
                },
              }
            : {}),
        });
      }),
    ),
  );
  return {
    versao: 1,
    atualizadoEm: p.atualizadoEm,
    materias: c.materias,
    semanas: c.semanas,
    tarefas,
    agenda: p.agenda,
    folgas: p.folgas,
    sessao: p.sessao,
    notas: p.notas,
  };
}

function temRegistro(r: Registro): boolean {
  return r.feita || r.data !== null || r.chEfetivaMin !== null || r.questoes !== null || r.acertos !== null || !!r.plano || !!r.hora || !!r.partes?.length || !!r.estudos?.length;
}

// O contrário: tira dos Dados o que é dela. Registros de itens que saíram do
// cronograma continuam guardados (se o admin desfizer, eles voltam).
export function extrair(d: Dados, base: Progresso): Progresso {
  const itens: Record<string, Registro> = { ...base.itens };
  for (const t of d.tarefas) {
    const r: Registro = {
      feita: t.feita, data: t.data, chEfetivaMin: t.chEfetivaMin, questoes: t.questoes, acertos: t.acertos,
      plano: t.plano ?? null, hora: t.hora ?? null, partes: t.partes ?? null, estudos: t.estudos ?? null,
    };
    if (temRegistro(r)) itens[t.key] = r;
    else delete itens[t.key];
  }
  return { versao: 1, atualizadoEm: base.atualizadoEm, itens, agenda: d.agenda, folgas: d.folgas, sessao: d.sessao, notas: d.notas };
}
