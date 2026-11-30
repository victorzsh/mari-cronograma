import { useMemo, useState } from 'react';
import { useDados, useLoja } from '../data/store';
import type { Cronograma, DiaCron, Item, LinkAula, Materia, ModoBloco, Tipo } from '../data/model';
import { novoId } from '../data/model';
import type { RefAula } from '../data/montar';
import { aulasDoItem, ehBloco, faixas, indiceAulas, NOME_MODO, ordenarRefs, siglaDe, tempos, tituloBloco } from '../data/montar';
import type { Carga, EstadoRegua, Situacao, Sugestao } from '../data/semana';
import { atalhosBloco, candidatasBloco, cargaDia, diasEmOrdem, estadoNaRegua, metaDia, resumoSemana, situacoes, siglaRef, sugestaoRevisao } from '../data/semana';
import { fmtMin } from '../data/logica';
import { EditorDica, EditorLinks } from './Dica';
import { Shell } from './Shell';
import { ir, link } from './rota';
import { acharItem, CampoMin, CampoTexto, lerMin, lugares, moverItem, rotuloLugar } from './admin';

const nomeDia = (d: DiaCron, i: number) => `Dia ${i + 1}${d.nome ? ` · ${d.nome}` : ''}`;
const pad2 = (n: number) => String(n).padStart(2, '0');

interface BlocoAberto {
  diaId: string;
  itemId?: string; // editando um bloco que já existe
  aulas?: string[]; // aulas já marcadas (sugestão)
}

export function Montar({ n }: { n?: string }) {
  const d = useDados();
  const { cronograma, alterarCronograma } = useLoja();
  const c = cronograma!;
  const total = c.semanas.length;
  const sIdx = Math.min(Math.max(1, Number(n) || total), Math.max(1, total)) - 1;
  const semana = c.semanas[sIdx];
  const idx = useMemo(() => indiceAulas(c), [c]);
  const onde = useMemo(() => lugares(c), [c]);
  const sit = useMemo(() => situacoes(c, idx), [c, idx]);
  const feitas = new Set(d.tarefas.filter((t) => t.feita).map((t) => t.key));
  const meta = metaDia(c);

  const [sel, setSel] = useState<string | null>(null);
  const [picker, setPicker] = useState<string | null>(null); // id do dia com o seletor aberto
  const [bloco, setBloco] = useState<BlocoAberto | null>(null);
  const [mat, setMat] = useState<string | null>(null);
  const [arrastando, setArrastando] = useState<string | null>(null);
  const [alvo, setAlvo] = useState<string | null>(null);

  const mudar = (msg: string, fn: (c: Cronograma) => void) => alterarCronograma(msg, fn);

  const novaSemana = () => {
    const id = novoId();
    mudar(`Semana ${total + 1} criada`, (x) => {
      // Já nasce com tantos dias quanto a última semana (ou 5).
      const ult = x.semanas[x.semanas.length - 1];
      const qtd = ult ? Math.max(1, ult.dias.length) : 5;
      x.semanas.push({ id, dias: Array.from({ length: qtd }, () => ({ id: novoId(), itens: [] })) });
    });
    ir(`montar/${total + 1}`);
  };

  const cargaSemana: Carga = { t: 0, r: 0, q: 0, total: 0 };
  for (const dia of semana?.dias ?? []) {
    const x = cargaDia(dia, idx);
    cargaSemana.t += x.t; cargaSemana.r += x.r; cargaSemana.q += x.q; cargaSemana.total += x.total;
  }
  const aulasSemana = semana ? semana.dias.reduce((s, dia) => s + dia.itens.filter((it) => it.tipo !== 'revisao').length, 0) : 0;
  const itensSemana = semana ? semana.dias.reduce((s, dia) => s + dia.itens.length, 0) : 0;

  const adicionar = (dia: DiaCron, aulaId: string) => {
    const ref = idx.get(aulaId);
    if (!ref) return;
    // Se a aula já está como teoria em outro lugar, a nova entra como revisão.
    const tipo: Tipo = onde.get(aulaId)?.some((l) => l.tipo === 'teoria') ? 'revisao' : 'teoria';
    const id = novoId();
    mudar(`${siglaDe(ref.materia)} ${pad2(ref.n)} em S${sIdx + 1}·D${semana.dias.indexOf(dia) + 1}`, (x) => {
      x.semanas[sIdx].dias.find((y) => y.id === dia.id)?.itens.push({ id, aulaId, ...(tipo === 'revisao' ? { tipo } : {}) });
    });
  };

  const soltar = (diaId: string, pos: number) => {
    const id = arrastando;
    setArrastando(null);
    setAlvo(null);
    if (!id) return;
    mudar('Aula movida', (x) => moverItem(x, id, diaId, pos));
  };

  const abrirPicker = (diaId: string | null) => { setPicker(diaId); if (diaId) { setBloco(null); setSel(null); } };
  const abrirBloco = (b: BlocoAberto | null) => { setBloco(b); if (b) { setPicker(null); setSel(null); } };

  const selInfo = sel ? acharItem(c, sel) : null;
  const selRef = selInfo ? idx.get(selInfo.item.aulaId) : undefined;
  const materiaPicker = c.materias.find((m) => m.id === mat) ?? c.materias[0];
  const diaRegua = picker ?? bloco?.diaId ?? null;

  return (
    <Shell secao="montar">
      <div className="miolo">
        <section className="cabeca">
          <span className="numerao">{total ? sIdx + 1 : 0}<small>/{total}</small></span>
          <p>{total ? 'semanas no cronograma. Cada dia é uma linha: arraste as aulas entre os dias ou clique numa para editar.' : 'semanas ainda. Crie a primeira e coloque aulas nos dias.'}</p>
          <div className="fim" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            {total > 1 && (
              <div className="grupo-seg mono" role="group" aria-label="Semana" style={{ flexWrap: 'wrap' }}>
                {c.semanas.map((s, i) => (
                  <button key={s.id} type="button" className={i === sIdx ? 'on' : ''} onClick={() => ir(`montar/${i + 1}`)} title={s.nome}>S{i + 1}</button>
                ))}
              </div>
            )}
            <button type="button" className="btn btn-ink btn-peq" onClick={novaSemana}>+ Semana</button>
          </div>
        </section>

        {c.materias.length === 0 && (
          <div className="vazio">Antes de montar, cadastre as matérias e as aulas em <a href={link('aulas')}>Aulas</a>.</div>
        )}

        {semana && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <header style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '10px 24px', borderBottom: '2px solid var(--ink)', paddingBottom: 12 }}>
              <h2 style={{ margin: 0, fontSize: 32, fontWeight: 600, letterSpacing: '-.03em' }}>Semana {sIdx + 1}</h2>
              <CampoTexto
                rotulo="Nome da semana"
                placeholder="nome (opcional), ex.: Citologia"
                valor={semana.nome ?? ''}
                className="campo campo-largo"
                style={{ width: 280, height: 36, fontSize: 15 }}
                gravar={(v) => mudar(`Semana ${sIdx + 1} renomeada`, (x) => { x.semanas[sIdx].nome = v.trim() || undefined; })}
              />
              <span className="mono muted" style={{ fontSize: 12 }}>
                {aulasSemana} aulas · {fmtMin(cargaSemana.t)} teoria{cargaSemana.r ? ` · ${fmtMin(cargaSemana.r)} revisão` : ''}{cargaSemana.q ? ` · ${fmtMin(cargaSemana.q)} questões` : ''} · {semana.dias.length} dias
              </span>
              <span style={{ marginLeft: 'auto', display: 'flex', gap: 4 }}>
                <button type="button" className="btn btn-texto btn-peq" disabled={sIdx === 0} onClick={() => { mudar('Semana movida', (x) => { const [s] = x.semanas.splice(sIdx, 1); x.semanas.splice(sIdx - 1, 0, s); }); ir(`montar/${sIdx}`); }}>← antes</button>
                <button type="button" className="btn btn-texto btn-peq" disabled={sIdx === total - 1} onClick={() => { mudar('Semana movida', (x) => { const [s] = x.semanas.splice(sIdx, 1); x.semanas.splice(sIdx + 1, 0, s); }); ir(`montar/${sIdx + 2}`); }}>depois →</button>
                <button
                  type="button"
                  className="btn btn-texto btn-peq"
                  onClick={() => {
                    if (itensSemana && !confirm(`Remover a Semana ${sIdx + 1} e as ${itensSemana} tarefas colocadas nela? O que ela já registrou fica guardado.`)) return;
                    mudar(`Semana ${sIdx + 1} removida`, (x) => { x.semanas.splice(sIdx, 1); });
                    ir(`montar/${Math.max(1, sIdx)}`);
                  }}
                >
                  Remover semana
                </button>
              </span>
            </header>

            <Placar c={c} sIdx={sIdx} idx={idx} sit={sit} diaRegua={diaRegua} carga={cargaSemana} aulas={aulasSemana} meta={meta} gravarMeta={(v) => mudar('Meta por dia ajustada', (x) => { x.metaDiaMin = v ?? undefined; })} />
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12 }}>
              <LegendaRegua />
              <span className="mp-leg">
                <span><i className="lc t" />teoria</span>
                <span><i className="lc r" />revisão</span>
                <span><i className="lc q" />questões</span>
                <span><i className="lc meta" />meta {fmtMin(meta)}</span>
                <span><i className="lc sug" />sugestão de revisão</span>
              </span>
            </div>
          </section>
        )}

        {semana && (
          <section style={{ display: 'flex', flexDirection: 'column' }}>
            {semana.dias.map((dia, di) => {
              const cg = cargaDia(dia, idx);
              const folga = meta - cg.total;
              const aberto = picker === dia.id;
              const editando = bloco?.diaId === dia.id;
              const sug = !aberto && !editando ? sugestaoRevisao(c, idx, dia.id) : null;
              return (
                <div key={dia.id} className={`m-dia${aberto || editando ? ' mp-sel' : ''}`}>
                  <div className="m-dia-topo">
                    <strong style={{ fontSize: 16, minWidth: 52 }}>Dia {di + 1}</strong>
                    <CampoTexto
                      rotulo={`Nome do dia ${di + 1}`}
                      placeholder="nome (opcional)"
                      valor={dia.nome ?? ''}
                      style={{ width: 200, height: 32, fontSize: 14 }}
                      gravar={(v) => mudar(`Dia ${di + 1} renomeado`, (x) => { x.semanas[sIdx].dias[di].nome = v.trim() || undefined; })}
                    />
                    <span className="mono" style={{ fontSize: 12 }}>{fmtMin(cg.total)}</span>
                    <BarraCarga c={cg} meta={meta} />
                    <span className="mono" style={{ fontSize: 11, color: folga < -10 ? 'var(--erro)' : 'var(--muted)' }}>
                      {folga > 0 ? `cabe +${fmtMin(folga)}` : folga < -10 ? `${fmtMin(-folga)} acima` : 'cheio'}
                    </span>
                    <span style={{ marginLeft: 'auto', display: 'flex', gap: 4 }}>
                      <button type="button" className="btn btn-texto btn-peq" disabled={di === 0} aria-label={`Subir o dia ${di + 1}`} onClick={() => mudar('Dias reordenados', (x) => { const ds = x.semanas[sIdx].dias; [ds[di - 1], ds[di]] = [ds[di], ds[di - 1]]; })}>↑</button>
                      <button type="button" className="btn btn-texto btn-peq" disabled={di === semana.dias.length - 1} aria-label={`Descer o dia ${di + 1}`} onClick={() => mudar('Dias reordenados', (x) => { const ds = x.semanas[sIdx].dias; [ds[di + 1], ds[di]] = [ds[di], ds[di + 1]]; })}>↓</button>
                      <button
                        type="button"
                        className="btn btn-texto btn-peq"
                        onClick={() => {
                          if (dia.itens.length && !confirm(`Remover o Dia ${di + 1} e as ${dia.itens.length} tarefas dele?`)) return;
                          mudar(`Dia ${di + 1} da semana ${sIdx + 1} removido`, (x) => { x.semanas[sIdx].dias.splice(di, 1); });
                        }}
                      >
                        Remover dia
                      </button>
                    </span>
                  </div>

                  <div
                    className={`m-tiles${alvo === dia.id ? ' alvo' : ''}`}
                    onDragOver={(e) => { if (arrastando) { e.preventDefault(); setAlvo(dia.id); } }}
                    onDragLeave={(e) => { if (e.currentTarget === e.target) setAlvo(null); }}
                    onDrop={(e) => { e.preventDefault(); soltar(dia.id, dia.itens.length); }}
                  >
                    {dia.itens.map((it, ii) => (
                      <TileItem
                        key={it.id}
                        it={it}
                        idx={idx}
                        cls={`${sel === it.id || bloco?.itemId === it.id ? ' sel' : ''}${feitas.has(it.id) ? ' feito' : ''}${arrastando === it.id ? ' arrastando' : ''}`}
                        onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', it.id); setArrastando(it.id); }}
                        onDragEnd={() => { setArrastando(null); setAlvo(null); }}
                        onDragOver={(e) => { if (arrastando) { e.preventDefault(); e.stopPropagation(); setAlvo(dia.id); } }}
                        onDrop={(e) => { e.preventDefault(); e.stopPropagation(); soltar(dia.id, ii); }}
                        onClick={() => {
                          if (it.tipo === 'revisao') abrirBloco(bloco?.itemId === it.id ? null : { diaId: dia.id, itemId: it.id });
                          else { setSel(sel === it.id ? null : it.id); setBloco(null); }
                        }}
                      />
                    ))}
                    {sug && <TileSugestao s={sug} onClick={() => abrirBloco({ diaId: dia.id, aulas: sug.aulaIds })} />}
                    <button type="button" className={`m-add${aberto ? ' on' : ''}`} aria-expanded={aberto} onClick={() => abrirPicker(aberto ? null : dia.id)} disabled={c.materias.length === 0}>
                      {aberto ? 'fechar' : '+ aula'}
                    </button>
                    <button type="button" className={`m-add mp-addr${editando ? ' on' : ''}`} aria-expanded={editando} onClick={() => abrirBloco(editando ? null : { diaId: dia.id })} disabled={c.materias.length === 0}>
                      {editando ? 'fechar' : '+ revisão'}
                    </button>
                  </div>

                  {aberto && materiaPicker && (
                    <Seletor c={c} idx={idx} sit={sit} sIdx={sIdx} dia={dia} di={di} materia={materiaPicker} setMat={setMat} adicionar={adicionar} onde={onde} />
                  )}
                  {editando && bloco && (
                    <EditorBloco
                      key={`${bloco.itemId ?? 'novo'}-${(bloco.aulas ?? []).join(',')}`}
                      c={c}
                      idx={idx}
                      dia={dia}
                      di={di}
                      sIdx={sIdx}
                      aberto={bloco}
                      feita={!!bloco.itemId && feitas.has(bloco.itemId)}
                      mudar={mudar}
                      fechar={() => setBloco(null)}
                    />
                  )}
                </div>
              );
            })}

            <div style={{ paddingTop: 16 }}>
              <button type="button" className="btn btn-linha btn-peq" onClick={() => mudar(`Dia ${semana.dias.length + 1} na semana ${sIdx + 1}`, (x) => { x.semanas[sIdx].dias.push({ id: novoId(), itens: [] }); })}>
                + Dia
              </button>
            </div>
          </section>
        )}

        {selInfo && selRef && (
          <section className="m-sel" aria-label="Aula selecionada">
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '8px 20px' }}>
              <span className="rotulo">S{selInfo.s + 1}·D{selInfo.d + 1}·{selInfo.idx + 1}{feitas.has(selInfo.item.id) ? ' · estudada' : ''}</span>
              <h3 style={{ margin: 0, fontSize: 22, fontWeight: 600, letterSpacing: '-.02em' }}>
                {selRef.materia.nome} · aula {pad2(selRef.n)}: {selRef.aula.titulo}
              </h3>
              <button type="button" className="btn btn-texto btn-peq" style={{ marginLeft: 'auto' }} onClick={() => setSel(null)}>fechar</button>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px 36px', alignItems: 'flex-end' }}>
              <label className="campo-rotulo">
                DURAÇÃO NESTE DIA (MIN)
                <CampoMin
                  rotulo="Duração neste dia"
                  valor={selInfo.item.min ?? null}
                  padrao={selRef.aula.min}
                  gravar={(v) => mudar('Duração ajustada', (x) => { const r = acharItem(x, selInfo.item.id); if (r) r.item.min = v ?? undefined; })}
                />
              </label>
              <label className="campo-rotulo">
                MOVER PARA
                <select
                  className="campo campo-largo"
                  style={{ width: 240, height: 36, fontSize: 14 }}
                  value={c.semanas[selInfo.s].dias[selInfo.d].id}
                  onChange={(e) => mudar('Aula movida', (x) => moverItem(x, selInfo.item.id, e.target.value, Infinity))}
                >
                  {c.semanas.map((s, si) => (
                    <optgroup key={s.id} label={`Semana ${si + 1}${s.nome ? ` · ${s.nome}` : ''}`}>
                      {s.dias.map((dd, ddi) => <option key={dd.id} value={dd.id}>S{si + 1} · {nomeDia(dd, ddi)}</option>)}
                    </optgroup>
                  ))}
                </select>
              </label>
              <div style={{ display: 'flex', gap: 4 }}>
                <button type="button" className="btn btn-linha btn-peq" disabled={selInfo.idx === 0} aria-label="Uma posição antes" onClick={() => mudar('Aulas reordenadas', (x) => { const r = acharItem(x, selInfo.item.id); if (r) moverItem(x, r.item.id, r.dia.id, r.idx - 1); })}>←</button>
                <button type="button" className="btn btn-linha btn-peq" disabled={selInfo.idx === selInfo.dia.itens.length - 1} aria-label="Uma posição depois" onClick={() => mudar('Aulas reordenadas', (x) => { const r = acharItem(x, selInfo.item.id); if (r) moverItem(x, r.item.id, r.dia.id, r.idx + 2); })}>→</button>
              </div>
              <button
                type="button"
                className="btn btn-texto btn-peq"
                onClick={() => {
                  if (feitas.has(selInfo.item.id) && !confirm('Ela já estudou esta aula aqui. Tirar do cronograma? Ela deixa de aparecer nas telas dela, mas o registro continua guardado no progresso.')) return;
                  mudar(`${siglaDe(selRef.materia)} ${pad2(selRef.n)} tirada de S${selInfo.s + 1}·D${selInfo.d + 1}`, (x) => {
                    const r = acharItem(x, selInfo.item.id);
                    if (r) r.dia.itens.splice(r.idx, 1);
                  });
                  setSel(null);
                }}
              >
                Tirar do dia
              </button>
            </div>
            <span className="muted" style={{ fontSize: 13 }}>
              Esta aula está em: {(onde.get(selRef.aula.id) ?? []).map(rotuloLugar).join(', ')}. <a href={link('mapa/' + selRef.materia.id)}>Ver a matéria</a>
            </span>
          </section>
        )}
      </div>
    </Shell>
  );
}

// ---------- peças ----------

function BarraCarga({ c, meta, largura = 200 }: { c: Carga; meta: number; largura?: number }) {
  const escala = Math.max(meta * 1.5, c.total);
  const p = (m: number) => `${((m / escala) * 100).toFixed(1)}%`;
  return (
    <span className="mp-carga" style={{ width: largura }} title={`teoria ${fmtMin(c.t)} · revisão ${fmtMin(c.r)} · questões ${fmtMin(c.q)} · meta ${fmtMin(meta)}`}>
      <i className="t" style={{ width: p(c.t) }} />
      <i className="r" style={{ width: p(c.r) }} />
      <i className="q" style={{ width: p(c.q) }} />
      <b style={{ left: p(meta) }} />
    </span>
  );
}

function LegendaRegua() {
  return (
    <span className="mp-leg">
      <span><i className="rq antes" />semanas anteriores</span>
      <span><i className="rq sem" />nesta semana</span>
      <span><i className="rq aqui" />no dia aberto</span>
      <span><i className="rq depois" />semanas seguintes</span>
      <span><i className="rq fora" />ainda fora</span>
      <span><i className="rq sem cob" />com revisão</span>
    </span>
  );
}

// Um quadrado por aula da matéria.
function Regua({ m, sit, sIdx, diaId, numeros = false, max, aoClicar }: { m: Materia; sit: Map<string, Situacao>; sIdx: number; diaId: string | null; numeros?: boolean; max?: number; aoClicar?: (aulaId: string) => void }) {
  const lista = max ? m.aulas.slice(0, max) : m.aulas;
  return (
    <span className={`mp-regua${numeros ? ' num' : ''}`}>
      {lista.map((a, i) => {
        const s = sit.get(a.id);
        const e: EstadoRegua = estadoNaRegua(s, sIdx, diaId);
        const cob = !!s?.revisoes.length;
        const onde = s?.teoria ? `S${s.teoria.s + 1}·D${s.teoria.d + 1}` : 'fora do cronograma';
        const titulo = `${siglaDe(m)} ${pad2(i + 1)} · ${a.titulo} · ${onde}${cob ? ` · ${s!.revisoes.length} revisão(ões)` : ''}`;
        const cls = `rq ${e}${cob ? ' cob' : ''}`;
        return aoClicar && e === 'fora' ? (
          <button key={a.id} type="button" className={cls} title={`${titulo} — clique para adicionar`} onClick={() => aoClicar(a.id)}>{numeros ? pad2(i + 1) : ''}</button>
        ) : (
          <i key={a.id} className={cls} title={titulo}>{numeros ? pad2(i + 1) : ''}</i>
        );
      })}
      {max && m.aulas.length > max && <span className="mono muted" style={{ fontSize: 10 }}>+{m.aulas.length - max}</span>}
    </span>
  );
}

function Placar({ c, sIdx, idx, sit, diaRegua, carga, aulas, meta, gravarMeta }: { c: Cronograma; sIdx: number; idx: Map<string, RefAula>; sit: Map<string, Situacao>; diaRegua: string | null; carga: Carga; aulas: number; meta: number; gravarMeta: (v: number | null) => void }) {
  const resumo = resumoSemana(c, sIdx, idx).filter((r) => r.materia.aulas.length > 0);
  const revisadas = resumo.reduce((s, r) => s + r.revisadas, 0);
  const blocosQ = new Set<string>();
  for (const dia of c.semanas[sIdx]?.dias ?? []) for (const it of dia.itens) if (it.tipo === 'revisao' && (it.modo === 'q' || it.modo === 'rq')) blocosQ.add(it.id);
  const dias = c.semanas[sIdx]?.dias.length ?? 0;
  return (
    <div className="mp-placar" role="table" aria-label="Resumo da semana por matéria">
      <div className="mp-pl-h" role="row">
        <span />
        <span>Matéria</span>
        <span>Aulas no curso (uma por quadrado)</span>
        <span className="n">Aulas</span>
        <span className="n">Teoria</span>
        <span className="n">Revisadas</span>
        <span className="n">Questões</span>
      </div>
      {resumo.map((r) => (
        <div key={r.materia.id} className={`mp-pl-r${r.aulas ? '' : ' vazio'}`} role="row">
          <span className="mp-sig">{siglaDe(r.materia)}</span>
          <a href={link('mapa/' + r.materia.id)} className="mp-nome">{r.materia.nome}</a>
          <Regua m={r.materia} sit={sit} sIdx={sIdx} diaId={diaRegua} max={48} />
          <span className="n n0">{r.aulas}</span>
          <span className="n">{r.aulas ? fmtMin(r.min) : '—'}</span>
          <span className="n" style={{ color: r.aulas && r.revisadas === r.aulas ? 'var(--rev)' : undefined }}>{r.aulas ? `${r.revisadas}/${r.aulas}` : '—'}</span>
          <span className={`n${r.blocosQ ? '' : ' muted'}`}>{r.blocosQ ? `${r.blocosQ} ${r.blocosQ > 1 ? 'blocos' : 'bloco'}${r.comLink ? ' · link' : ''}` : r.aulas ? 'nenhuma' : '—'}</span>
        </div>
      ))}
      <div className="mp-pl-r tot" role="row">
        <span />
        <span>Semana {sIdx + 1}</span>
        <span className="mono muted" style={{ fontSize: 11, fontWeight: 400, display: 'flex', alignItems: 'center', gap: 8 }}>
          {dias} dias · meta por dia
          <span className="mp-meta"><CampoMin rotulo="Meta de estudo por dia" valor={c.metaDiaMin ?? null} padrao={meta} gravar={gravarMeta} /></span>
          · {fmtMin(carga.total)} de {fmtMin(meta * dias)}
        </span>
        <span className="n">{aulas}</span>
        <span className="n">{fmtMin(carga.t)}</span>
        <span className="n" style={{ color: 'var(--rev)' }}>{aulas ? `${revisadas}/${aulas}` : '—'}</span>
        <span className="n">{blocosQ.size ? `${blocosQ.size} ${blocosQ.size > 1 ? 'blocos' : 'bloco'}` : '—'}</span>
      </div>
    </div>
  );
}

function TileItem({ it, idx, cls, ...ev }: { it: Item; idx: Map<string, RefAula>; cls: string } & Pick<React.ButtonHTMLAttributes<HTMLButtonElement>, 'onDragStart' | 'onDragEnd' | 'onDragOver' | 'onDrop' | 'onClick'>) {
  const refs = aulasDoItem(it, idx);
  const ref = refs[0];
  const tm = tempos(it, idx);
  if (ehBloco(it)) {
    const modo = it.modo ?? 'rev';
    return (
      <button type="button" draggable className={`m-tile rev mp-bloco${cls}`} title={`${NOME_MODO[modo]} · ${refs.map((r) => `${siglaRef(r)} ${r.aula.titulo}`).join(' · ')}`} {...ev}>
        <span className="sig"><span>↻ {faixas(refs) || '—'}</span><span>{fmtMin(tm.r + tm.q)}</span></span>
        <span className="tit">{it.titulo?.trim() || `${NOME_MODO[modo]}${modo !== 'rev' && it.qMeta ? ` · ${it.qMeta} q.` : ''}`}</span>
        {!!it.links?.length && <span className="mp-tag">✎ {it.links.length} {it.links.length > 1 ? 'links' : 'link'}</span>}
      </button>
    );
  }
  const rev = it.tipo === 'revisao';
  return (
    <button type="button" draggable className={`m-tile${rev ? ' rev' : ''}${cls}`} title={ref ? `${ref.materia.nome} · aula ${ref.n}: ${ref.aula.titulo}` : 'Aula apagada'} {...ev}>
      <span className="sig">
        <span>{ref ? siglaRef(ref) : '—'}{rev ? ' · rev' : ''}</span>
        <span>{fmtMin(tm.t + tm.r)}</span>
      </span>
      <span className="tit">{ref?.aula.titulo ?? 'aula apagada'}</span>
    </button>
  );
}

function TileSugestao({ s, onClick }: { s: Sugestao; onClick: () => void }) {
  return (
    <button type="button" className="m-tile mp-sug" onClick={onClick} title={`Sugestão: revisar ${s.faixa} (${s.motivo}). Não entra sozinha: clique para montar o bloco.`}>
      <span className="sig"><span>↻ cabe revisão</span><span>~{fmtMin(s.min)}</span></span>
      <span className="tit">{s.faixa} · {s.motivo}</span>
      <span className="mp-tag">+ criar bloco</span>
    </button>
  );
}

// Seletor de aulas de um dia, com a régua da matéria em cima.
function Seletor({ c, idx, sit, sIdx, dia, di, materia, setMat, adicionar, onde }: { c: Cronograma; idx: Map<string, RefAula>; sit: Map<string, Situacao>; sIdx: number; dia: DiaCron; di: number; materia: Materia; setMat: (id: string) => void; adicionar: (dia: DiaCron, aulaId: string) => void; onde: ReturnType<typeof lugares> }) {
  const resumo = new Map(resumoSemana(c, sIdx, idx).map((r) => [r.materia.id, r]));
  const prox = materia.aulas.find((a) => !onde.get(a.id)?.length);
  return (
    <div className="m-picker">
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
        <span className="rotulo">Adicionar ao {nomeDia(dia, di)}</span>
        <div className="mp-mtabs" role="group" aria-label="Matéria">
          {c.materias.map((m) => {
            const r = resumo.get(m.id);
            return (
              <button key={m.id} type="button" className={`${m.id === materia.id ? 'on' : ''}${r?.aulas ? '' : ' zero'}`} title={m.nome} onClick={() => setMat(m.id)}>
                {siglaDe(m)}
                <small>{r?.aulas ?? 0} · {fmtMin(r?.min ?? 0)}</small>
              </button>
            );
          })}
        </div>
        <strong style={{ fontSize: 14 }}>{materia.nome}</strong>
        {prox && (
          <button type="button" className="btn btn-ink btn-peq" style={{ marginLeft: 'auto' }} onClick={() => adicionar(dia, prox.id)}>
            + Próxima fora do cronograma ({pad2(materia.aulas.indexOf(prox) + 1)})
          </button>
        )}
      </div>
      {materia.aulas.length === 0 ? (
        <span className="muted" style={{ fontSize: 14 }}>Esta matéria não tem aulas. <a href={link('aulas/' + materia.id)}>Cadastrar</a></span>
      ) : (
        <>
          <Regua m={materia} sit={sit} sIdx={sIdx} diaId={dia.id} numeros aoClicar={(id) => adicionar(dia, id)} />
          <div className="m-lista">
            {materia.aulas.map((a, ai) => {
              const ls = onde.get(a.id) ?? [];
              const aqui = dia.itens.some((it) => it.aulaId === a.id && it.tipo !== 'revisao');
              const e = estadoNaRegua(sit.get(a.id), sIdx, dia.id);
              const ehProx = a.id === prox?.id;
              return (
                <button key={a.id} type="button" className={`m-opcao${ls.length ? ' usada' : ''}${ehProx ? ' mp-prox' : ''}`} onClick={() => adicionar(dia, a.id)} disabled={aqui}>
                  <span className="mono" style={{ fontSize: 12 }}>{pad2(ai + 1)}</span>
                  <span className="tit">{a.titulo}</span>
                  <span className="mono muted" style={{ fontSize: 11 }}>{fmtMin(a.min)}</span>
                  <span className={`mp-chip ${aqui ? 'aqui' : ls.length ? e : ehProx ? 'add' : ''}`}>{aqui ? 'neste dia' : ls.length ? ls.map(rotuloLugar).join(' ') : ehProx ? '+ próxima' : 'fora'}</span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

// Bloco de revisão e/ou questões: vale para as aulas marcadas, mesmo em dias diferentes.
function EditorBloco({ c, idx, dia, di, sIdx, aberto, feita, mudar, fechar }: { c: Cronograma; idx: Map<string, RefAula>; dia: DiaCron; di: number; sIdx: number; aberto: BlocoAberto; feita: boolean; mudar: (msg: string, fn: (c: Cronograma) => void) => void; fechar: () => void }) {
  const existente = aberto.itemId ? acharItem(c, aberto.itemId)?.item : undefined;
  const inicial = existente ? (existente.aulaIds?.length ? existente.aulaIds : [existente.aulaId]) : aberto.aulas ?? [];
  const [modo, setModo] = useState<ModoBloco>(existente ? (ehBloco(existente) ? existente.modo ?? 'rev' : 'rev') : 'rev');
  const [marcadas, setMarcadas] = useState<Set<string>>(new Set(inicial));
  const [titulo, setTitulo] = useState(existente?.titulo ?? '');
  const [revTxt, setRevTxt] = useState(existente && ehBloco(existente) && existente.min != null && (existente.modo ?? 'rev') !== 'q' ? String(existente.min) : '');
  const [qTxt, setQTxt] = useState(existente?.qMin != null ? String(existente.qMin) : '');
  const [qMeta, setQMeta] = useState(existente?.qMeta != null ? String(existente.qMeta) : '');
  const [dica, setDica] = useState(existente?.dica ?? '');
  const [links, setLinks] = useState<LinkAula[]>(existente?.links ?? []);
  const [tudo, setTudo] = useState(false);
  const [erro, setErro] = useState('');

  const diaG = diasEmOrdem(c).find((x) => x.dia.id === dia.id)?.g ?? 0;
  const cands = candidatasBloco(c, idx, dia.id);
  const atalhos = atalhosBloco(cands, diaG, idx);
  const visiveis = cands.filter((x) => tudo || diaG - x.onde.g <= 14 || marcadas.has(x.ref.aula.id));
  const escondidas = cands.length - visiveis.length;
  // Matérias na ordem em que apareceram por último (as mais recentes primeiro).
  const grupos = new Map<string, typeof cands>();
  for (const x of [...visiveis].sort((a, b) => b.onde.g - a.onde.g)) grupos.set(x.ref.materia.id, [...(grupos.get(x.ref.materia.id) ?? []), x]);
  for (const [k, xs] of grupos) grupos.set(k, xs.sort((a, b) => a.ref.n - b.ref.n));

  const refsSel = ordenarRefs([...marcadas].map((id) => idx.get(id)).filter((r): r is RefAula => !!r), idx);
  const teoria = refsSel.reduce((s, r) => s + r.aula.min, 0);
  const autoMin = Math.max(5, Math.round(teoria * 0.25));
  const revMin = revTxt.trim() ? lerMin(revTxt) : autoMin;
  const qMin = qTxt.trim() ? lerMin(qTxt) : autoMin;
  const tituloAuto = tituloBloco({ id: '', aulaId: '', tipo: 'revisao', modo }, refsSel);

  const alternar = (id: string) => setMarcadas((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const salvar = () => {
    if (!refsSel.length) return setErro('Marque pelo menos uma aula.');
    if (modo !== 'q' && (revMin === null || revMin <= 0)) return setErro('Tempo de revisão inválido (ex.: 20, 0h25).');
    if (modo !== 'rev' && (qMin === null || qMin <= 0)) return setErro('Tempo de questões inválido (ex.: 15, 0h20).');
    const meta = qMeta.trim() ? Number(qMeta) : null;
    if (meta !== null && (!Number.isFinite(meta) || meta < 0)) return setErro('Meta de questões inválida.');
    const ids = refsSel.map((r) => r.aula.id);
    const dados: Omit<Item, 'id'> = {
      aulaId: ids[0],
      tipo: 'revisao',
      aulaIds: ids,
      modo,
      min: modo === 'q' ? 0 : revMin!,
      ...(titulo.trim() ? { titulo: titulo.trim() } : {}),
      ...(modo !== 'rev' ? { qMin: qMin!, ...(meta !== null ? { qMeta: meta } : {}) } : {}),
      ...(dica.trim() ? { dica } : {}),
      ...(links.length ? { links } : {}),
    };
    const nome = `${NOME_MODO[modo]} ${faixas(refsSel)}`;
    if (existente) {
      mudar(`${nome} atualizada em S${sIdx + 1}·D${di + 1}`, (x) => {
        const r = acharItem(x, existente.id);
        if (r) r.dia.itens[r.idx] = { id: existente.id, ...dados };
      });
    } else {
      const id = novoId();
      mudar(`${nome} em S${sIdx + 1}·D${di + 1}`, (x) => {
        for (const s of x.semanas) for (const dd of s.dias) if (dd.id === dia.id) dd.itens.push({ id, ...dados });
      });
    }
    fechar();
  };

  const tirar = () => {
    if (!existente) return;
    if (feita && !confirm('Ela já fez esta revisão. Tirar do cronograma? O registro continua guardado no progresso.')) return;
    mudar(`Revisão tirada de S${sIdx + 1}·D${di + 1}`, (x) => { const r = acharItem(x, existente.id); if (r) r.dia.itens.splice(r.idx, 1); });
    fechar();
  };

  const previa: Item = { id: 'previa', aulaId: refsSel[0]?.aula.id ?? '', tipo: 'revisao', aulaIds: refsSel.map((r) => r.aula.id), modo, min: modo === 'q' ? 0 : revMin ?? 0, qMin: qMin ?? 0, titulo: titulo.trim() || undefined, links };

  return (
    <div className="m-picker mp-editor">
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 14 }}>
        <span className="rotulo">{existente ? 'Bloco' : 'Novo bloco'} no {nomeDia(dia, di)}</span>
        <div className="grupo-seg mono" role="group" aria-label="Tipo do bloco">
          {(['rev', 'q', 'rq'] as const).map((m) => (
            <button key={m} type="button" className={modo === m ? 'on' : ''} onClick={() => setModo(m)}>{NOME_MODO[m]}</button>
          ))}
        </div>
        <span className="muted" style={{ fontSize: 13 }}>Vale para as aulas que você marcar, mesmo em dias diferentes.</span>
      </div>

      <div className="mp-ed">
        <div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 6 }}>
            <span className="rotulo">Aulas do bloco</span>
            <span className="mono" style={{ fontSize: 11 }}>{refsSel.length} {refsSel.length === 1 ? 'marcada' : 'marcadas'}{refsSel.length ? ` · ${fmtMin(teoria)} de teoria · ${faixas(refsSel)}` : ''}</span>
            {refsSel.length > 0 && <button type="button" className="btn btn-texto btn-peq" style={{ marginLeft: 'auto', height: 26 }} onClick={() => setMarcadas(new Set())}>limpar</button>}
          </div>
          {atalhos.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginBottom: 6 }}>
              <span className="mono muted" style={{ fontSize: 11 }}>atalhos:</span>
              {atalhos.map((a) => (
                <button key={a.rotulo} type="button" className="mp-chip add" onClick={() => setMarcadas(new Set(a.aulaIds))}>{a.rotulo}</button>
              ))}
            </div>
          )}
          {cands.length === 0 && <div className="muted" style={{ fontSize: 14, padding: '12px 0' }}>Nenhuma aula entrou como teoria até este dia.</div>}
          {[...grupos.entries()].map(([mid, xs]) => (
            <div key={mid}>
              <div className="mp-al-g">{xs[0].ref.materia.nome}</div>
              {xs.map((x) => {
                const on = marcadas.has(x.ref.aula.id);
                return (
                  <label key={x.ref.aula.id} className={`mp-al${on ? ' on' : ''}`}>
                    <input type="checkbox" checked={on} onChange={() => alternar(x.ref.aula.id)} />
                    <span className="mono" style={{ fontSize: 12 }}>{siglaRef(x.ref)}</span>
                    <span className="tit">{x.ref.aula.titulo}</span>
                    <span className="mono muted" style={{ fontSize: 11 }}>S{x.onde.s + 1}·D{x.onde.d + 1}</span>
                    <span className="mono" style={{ fontSize: 12 }}>{fmtMin(x.ref.aula.min)}</span>
                    {x.revisoes ? <span className="mp-chip rv">{x.revisoes > 1 ? `${x.revisoes} revisões` : 'já revisada'}</span> : <span />}
                  </label>
                );
              })}
            </div>
          ))}
          {escondidas > 0 && <button type="button" className="btn btn-texto btn-peq" style={{ paddingLeft: 4 }} onClick={() => setTudo(true)}>+ {escondidas} aulas mais antigas</button>}
        </div>

        <div className="mp-ed-lado">
          <label className="campo-rotulo">
            TÍTULO
            <input className="campo campo-largo" placeholder={tituloAuto} value={titulo} onChange={(e) => setTitulo(e.target.value)} style={{ height: 38 }} />
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16 }}>
            {modo !== 'q' && (
              <label className="campo-rotulo">
                REVISÃO
                <input className="campo" placeholder={String(autoMin)} value={revTxt} onChange={(e) => setRevTxt(e.target.value)} />
                <span className="muted" style={{ fontSize: 11, fontFamily: 'var(--sans)' }}>25% da teoria: {fmtMin(autoMin)}</span>
              </label>
            )}
            {modo !== 'rev' && (
              <>
                <label className="campo-rotulo">
                  QUESTÕES (TEMPO)
                  <input className="campo" placeholder={String(autoMin)} value={qTxt} onChange={(e) => setQTxt(e.target.value)} />
                </label>
                <label className="campo-rotulo">
                  META DE QUESTÕES
                  <input className="campo" inputMode="numeric" placeholder="ex.: 20" value={qMeta} onChange={(e) => setQMeta(e.target.value)} />
                </label>
              </>
            )}
          </div>
          <div className="campo-rotulo" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <EditorLinks links={links} gravar={setLinks} rotulo="LINKS (QUESTÕES, CADERNO, RESUMO)" />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span className="campo-rotulo">DICA PARA A MARI</span>
            <EditorDica valor={dica} gravar={setDica} />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, borderTop: '1px solid var(--line2)', paddingTop: 14 }}>
            {refsSel.length > 0 && <TileItem it={previa} idx={idx} cls="" />}
            <span className="muted" style={{ fontSize: 12, flex: 1 }}>Assim aparece no dia. Para a Mari, o bloco mostra as aulas que ele cobre, os links e a dica.</span>
          </div>
          {erro && <span role="alert" style={{ color: 'var(--erro)', fontSize: 13 }}>{erro}</span>}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <button type="button" className="btn btn-ink btn-peq" onClick={salvar}>{existente ? 'Salvar bloco' : `Colocar no dia ${di + 1}`}</button>
            <button type="button" className="btn btn-texto btn-peq" onClick={fechar}>Cancelar</button>
            {existente && <button type="button" className="btn btn-texto btn-peq" style={{ marginLeft: 'auto' }} onClick={tirar}>Tirar do dia</button>}
          </div>
        </div>
      </div>
    </div>
  );
}

