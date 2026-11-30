import type { AulaCad, Cronograma, Dados, Materia, Progresso, Registro, Tarefa } from './model';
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

// Cronograma + progresso -> o que as telas usam. Itens de aulas apagadas não aparecem.
export function montar(c: Cronograma | null, p: Progresso): Dados | null {
  if (!c) return null;
  const aulas = indiceAulas(c);
  const tarefas: Tarefa[] = [];
  let ordem = 0;
  c.semanas.forEach((s, si) =>
    s.dias.forEach((dia, di) =>
      dia.itens.forEach((it, ii) => {
        const ref = aulas.get(it.aulaId);
        if (!ref) return;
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
          sigla: ref.materia.sigla || siglaAuto(ref.materia.nome),
          descricao: ref.aula.titulo,
          tipo: it.tipo ?? 'teoria',
          chMin: it.min ?? ref.aula.min,
          dica: ref.aula.dica,
          links: ref.aula.links,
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
