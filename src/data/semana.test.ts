import type { Cronograma } from './model';
import { estadoAulas, revisoesDe, ordenadas, teoriasRevisadas } from './logica';
import { aulasDoItem, faixas, indiceAulas, montar, progressoVazio, tempos } from './montar';
import { cargaDia, situacoes, sugestaoRevisao } from './semana';
import { tirarAulas } from '../ui/admin';

const cron = (): Cronograma => ({
  versao: 1,
  atualizadoEm: '2026-11-01T00:00:00.000Z',
  materias: [
    { id: 'ni', nome: 'Noções de Informática', sigla: 'NI', aulas: [1, 2, 3, 4].map((n) => ({ id: `n${n}`, titulo: `Aula ${n}`, min: 40 })) },
    { id: 'hm', nome: 'História do Maranhão', sigla: 'HM', aulas: [{ id: 'h1', titulo: 'Colônia', min: 60 }] },
  ],
  semanas: [
    {
      id: 's1',
      dias: [
        { id: 'd1', itens: [{ id: 'i1', aulaId: 'n1' }, { id: 'i2', aulaId: 'n2' }, { id: 'i3', aulaId: 'h1' }] },
        { id: 'd2', itens: [{ id: 'i4', aulaId: 'n3' }] },
        {
          id: 'd3',
          itens: [
            // aulas fora de ordem: o bloco ordena pela matéria e pelo número
            { id: 'b1', aulaId: 'h1', tipo: 'revisao', aulaIds: ['h1', 'n3', 'n1', 'n2'], modo: 'rq', min: 30, qMin: 20, qMeta: 15, links: [{ titulo: 'Caderno', url: 'https://example.com' }] },
          ],
        },
      ],
    },
  ],
});

describe('blocos de revisão', () => {
  it('faixas junta aulas seguidas da mesma matéria', () => {
    const idx = indiceAulas(cron());
    const it = cron().semanas[0].dias[2].itens[0];
    const refs = aulasDoItem(it, idx);
    expect(refs.map((r) => r.aula.id)).toEqual(['n1', 'n2', 'n3', 'h1']);
    expect(faixas(refs)).toBe('NI 01–03 · HM 01');
    expect(faixas(['n1', 'n3', 'n4'].map((id) => idx.get(id)!))).toBe('NI 01, 03–04');
  });

  it('tempos separa revisão e questões conforme o modo', () => {
    const idx = indiceAulas(cron());
    const it = cron().semanas[0].dias[2].itens[0];
    expect(tempos(it, idx)).toEqual({ t: 0, r: 30, q: 20 });
    expect(tempos({ ...it, modo: 'q' }, idx)).toEqual({ t: 0, r: 0, q: 20 });
    expect(tempos({ ...it, modo: 'rev' }, idx)).toEqual({ t: 0, r: 30, q: 0 });
    // revisão antiga, de uma aula só: dura o tempo da aula
    expect(tempos({ id: 'x', aulaId: 'n1', tipo: 'revisao' }, idx)).toEqual({ t: 0, r: 40, q: 0 });
  });

  it('montar vira uma tarefa só, com as aulas, o título e os links do bloco', () => {
    const d = montar(cron(), progressoVazio())!;
    const b = d.tarefas.find((t) => t.key === 'b1')!;
    expect(b).toMatchObject({ tipo: 'revisao', chMin: 50, descricao: 'Revisão e questões de NI 01–03 · HM 01', aulaIds: ['n1', 'n2', 'n3', 'h1'] });
    expect(b.bloco).toMatchObject({ modo: 'rq', faixa: 'NI 01–03 · HM 01', revMin: 30, qMin: 20, qMeta: 15 });
    expect(b.links).toHaveLength(1);
  });

  it('o bloco revisa cada teoria e conta como revisão de cada aula', () => {
    const p = progressoVazio();
    p.itens.b1 = { feita: true, data: '2026-11-03', chEfetivaMin: 40, questoes: 15, acertos: 12 };
    const d = montar(cron(), p)!;
    const todas = ordenadas(d);
    const b = todas.find((t) => t.key === 'b1')!;
    expect(teoriasRevisadas(todas, b).map((t) => t.key)).toEqual(['i1', 'i2', 'i4', 'i3']);
    expect(revisoesDe(todas, todas.find((t) => t.key === 'i2')!).map((t) => t.key)).toEqual(['b1']);
    const n2 = estadoAulas(d).get('n2')!;
    expect(n2.noCronograma.map((t) => t.key)).toEqual(['i2', 'b1']);
    expect(n2).toMatchObject({ feita: true, min: 10 }); // 40 min divididos entre as 4 aulas
  });

  it('apagar uma aula tira ela dos blocos; bloco vazio sai do dia', () => {
    const c = cron();
    let itens = c.semanas[0].dias[2].itens;
    itens = tirarAulas(itens, (id) => id === 'n1');
    expect(itens[0]).toMatchObject({ aulaId: 'h1', aulaIds: ['h1', 'n3', 'n2'] });
    itens = tirarAulas(itens, (id) => ['n2', 'n3', 'h1'].includes(id));
    expect(itens).toEqual([]);
  });
});

describe('sugestão de revisão', () => {
  it('sugere as aulas do dia anterior quando o dia tem folga; nunca coloca sozinha', () => {
    const c = cron();
    c.semanas[0].dias[2].itens = [];
    c.metaDiaMin = 120;
    const idx = indiceAulas(c);
    const s = sugestaoRevisao(c, idx, 'd2');
    expect(s).toMatchObject({ aulaIds: ['n1', 'n2', 'h1'], faixa: 'NI 01–02 · HM 01', motivo: 'do dia anterior' });
    expect(s!.min).toBe(35); // 25% de 140 min
    expect(c.semanas[0].dias[1].itens).toHaveLength(1);
  });

  it('não sugere o que já tem revisão, nem quando o dia está cheio', () => {
    const c = cron();
    const idx = indiceAulas(c);
    // d3 revisa tudo de d1/d2: no dia seguinte não há o que sugerir
    c.semanas[0].dias.push({ id: 'd4', itens: [] });
    expect(sugestaoRevisao(c, idx, 'd4')).toBeNull();
    c.metaDiaMin = 60;
    c.semanas[0].dias[2].itens = [];
    expect(cargaDia(c.semanas[0].dias[1], idx).total).toBe(40);
    expect(sugestaoRevisao(c, idx, 'd2')).toBeNull(); // folga de 20 min não comporta os 35
  });

  it('situacoes marca a teoria e as revisões de cada aula', () => {
    const c = cron();
    const sit = situacoes(c, indiceAulas(c));
    expect(sit.get('n1')?.teoria?.dia.id).toBe('d1');
    expect(sit.get('n1')?.revisoes.map((x) => x.dia.id)).toEqual(['d3']);
  });
});
