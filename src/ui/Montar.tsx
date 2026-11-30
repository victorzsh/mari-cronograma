import { useState } from 'react';
import { useDados, useLoja } from '../data/store';
import type { Cronograma, DiaCron, Tipo } from '../data/model';
import { novoId } from '../data/model';
import { indiceAulas, siglaAuto } from '../data/montar';
import { fmtMin } from '../data/logica';
import { Shell } from './Shell';
import { ir, link } from './rota';
import { acharItem, CampoMin, CampoTexto, lugares, moverItem, rotuloLugar } from './admin';

const nomeDia = (d: DiaCron, i: number) => `Dia ${i + 1}${d.nome ? ` · ${d.nome}` : ''}`;

export function Montar({ n }: { n?: string }) {
  const d = useDados();
  const { cronograma, alterarCronograma } = useLoja();
  const c = cronograma!;
  const total = c.semanas.length;
  const sIdx = Math.min(Math.max(1, Number(n) || total), Math.max(1, total)) - 1;
  const semana = c.semanas[sIdx];
  const idx = indiceAulas(c);
  const onde = lugares(c);
  const feitas = new Set(d.tarefas.filter((t) => t.feita).map((t) => t.key));

  const [sel, setSel] = useState<string | null>(null);
  const [picker, setPicker] = useState<string | null>(null); // id do dia com o seletor aberto
  const [mat, setMat] = useState<string | null>(null);
  const [arrastando, setArrastando] = useState<string | null>(null);
  const [alvo, setAlvo] = useState<string | null>(null);

  const mudar = (msg: string, fn: (c: Cronograma) => void) => alterarCronograma(msg, fn);
  const minItem = (aulaId: string, min?: number | null) => min ?? idx.get(aulaId)?.aula.min ?? 0;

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

  const sl = semana ? (
    {
      min: semana.dias.reduce((s, dia) => s + dia.itens.reduce((a, it) => a + minItem(it.aulaId, it.min), 0), 0),
      aulas: semana.dias.reduce((s, dia) => s + dia.itens.length, 0),
    }
  ) : null;

  const adicionar = (dia: DiaCron, aulaId: string) => {
    const ref = idx.get(aulaId);
    if (!ref) return;
    // Se a aula já está como teoria em outro lugar, a nova entra como revisão.
    const tipo: Tipo = onde.get(aulaId)?.some((l) => l.tipo === 'teoria') ? 'revisao' : 'teoria';
    const id = novoId();
    mudar(`${ref.materia.sigla || siglaAuto(ref.materia.nome)} ${String(ref.n).padStart(2, '0')} em S${sIdx + 1}·D${semana.dias.indexOf(dia) + 1}`, (x) => {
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

  const selInfo = sel ? acharItem(c, sel) : null;
  const selRef = selInfo ? idx.get(selInfo.item.aulaId) : undefined;
  const materiaPicker = c.materias.find((m) => m.id === mat) ?? c.materias[0];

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

        {semana && sl && (
          <section style={{ display: 'flex', flexDirection: 'column' }}>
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
              <span className="mono muted" style={{ fontSize: 12 }}>{sl.aulas} aulas · {fmtMin(sl.min)} · {semana.dias.length} dias</span>
              <span style={{ marginLeft: 'auto', display: 'flex', gap: 4 }}>
                <button type="button" className="btn btn-texto btn-peq" disabled={sIdx === 0} onClick={() => { mudar('Semana movida', (x) => { const [s] = x.semanas.splice(sIdx, 1); x.semanas.splice(sIdx - 1, 0, s); }); ir(`montar/${sIdx}`); }}>← antes</button>
                <button type="button" className="btn btn-texto btn-peq" disabled={sIdx === total - 1} onClick={() => { mudar('Semana movida', (x) => { const [s] = x.semanas.splice(sIdx, 1); x.semanas.splice(sIdx + 1, 0, s); }); ir(`montar/${sIdx + 2}`); }}>depois →</button>
                <button
                  type="button"
                  className="btn btn-texto btn-peq"
                  onClick={() => {
                    if (sl.aulas && !confirm(`Remover a Semana ${sIdx + 1} e as ${sl.aulas} aulas colocadas nela? O que ela já registrou fica guardado.`)) return;
                    mudar(`Semana ${sIdx + 1} removida`, (x) => { x.semanas.splice(sIdx, 1); });
                    ir(`montar/${Math.max(1, sIdx)}`);
                  }}
                >
                  Remover semana
                </button>
              </span>
            </header>

            {semana.dias.map((dia, di) => {
              const minDia = dia.itens.reduce((a, it) => a + minItem(it.aulaId, it.min), 0);
              const aberto = picker === dia.id;
              return (
                <div key={dia.id} className="m-dia">
                  <div className="m-dia-topo">
                    <strong style={{ fontSize: 16, minWidth: 52 }}>Dia {di + 1}</strong>
                    <CampoTexto
                      rotulo={`Nome do dia ${di + 1}`}
                      placeholder="nome (opcional)"
                      valor={dia.nome ?? ''}
                      style={{ width: 220, height: 32, fontSize: 14 }}
                      gravar={(v) => mudar(`Dia ${di + 1} renomeado`, (x) => { x.semanas[sIdx].dias[di].nome = v.trim() || undefined; })}
                    />
                    <span className="mono muted" style={{ fontSize: 12 }}>{dia.itens.length} {dia.itens.length === 1 ? 'aula' : 'aulas'} · {fmtMin(minDia)}</span>
                    <span style={{ marginLeft: 'auto', display: 'flex', gap: 4 }}>
                      <button type="button" className="btn btn-texto btn-peq" disabled={di === 0} aria-label={`Subir o dia ${di + 1}`} onClick={() => mudar('Dias reordenados', (x) => { const ds = x.semanas[sIdx].dias; [ds[di - 1], ds[di]] = [ds[di], ds[di - 1]]; })}>↑</button>
                      <button type="button" className="btn btn-texto btn-peq" disabled={di === semana.dias.length - 1} aria-label={`Descer o dia ${di + 1}`} onClick={() => mudar('Dias reordenados', (x) => { const ds = x.semanas[sIdx].dias; [ds[di + 1], ds[di]] = [ds[di], ds[di + 1]]; })}>↓</button>
                      <button
                        type="button"
                        className="btn btn-texto btn-peq"
                        onClick={() => {
                          if (dia.itens.length && !confirm(`Remover o Dia ${di + 1} e as ${dia.itens.length} aulas dele?`)) return;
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
                    {dia.itens.map((it, ii) => {
                      const ref = idx.get(it.aulaId);
                      const rev = it.tipo === 'revisao';
                      return (
                        <button
                          key={it.id}
                          type="button"
                          draggable
                          className={`m-tile${rev ? ' rev' : ''}${sel === it.id ? ' sel' : ''}${feitas.has(it.id) ? ' feito' : ''}${arrastando === it.id ? ' arrastando' : ''}`}
                          onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', it.id); setArrastando(it.id); }}
                          onDragEnd={() => { setArrastando(null); setAlvo(null); }}
                          onDragOver={(e) => { if (arrastando) { e.preventDefault(); e.stopPropagation(); setAlvo(dia.id); } }}
                          onDrop={(e) => { e.preventDefault(); e.stopPropagation(); soltar(dia.id, ii); }}
                          onClick={() => setSel(sel === it.id ? null : it.id)}
                          title={ref ? `${ref.materia.nome} · aula ${ref.n}: ${ref.aula.titulo}` : 'Aula apagada'}
                        >
                          <span className="sig">
                            <span>{ref ? `${ref.materia.sigla || siglaAuto(ref.materia.nome)} ${String(ref.n).padStart(2, '0')}` : '—'}{rev ? ' · rev' : ''}</span>
                            <span>{fmtMin(minItem(it.aulaId, it.min))}</span>
                          </span>
                          <span className="tit">{ref?.aula.titulo ?? 'aula apagada'}</span>
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      className={`m-add${aberto ? ' on' : ''}`}
                      aria-expanded={aberto}
                      onClick={() => setPicker(aberto ? null : dia.id)}
                      disabled={c.materias.length === 0}
                    >
                      {aberto ? 'fechar' : '+ aula'}
                    </button>
                  </div>

                  {aberto && materiaPicker && (
                    <div className="m-picker">
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
                        <span className="rotulo">Adicionar ao {nomeDia(dia, di)}</span>
                        <div className="grupo-seg mono" role="group" aria-label="Matéria" style={{ flexWrap: 'wrap' }}>
                          {c.materias.map((m) => (
                            <button key={m.id} type="button" className={m.id === materiaPicker.id ? 'on' : ''} title={m.nome} onClick={() => setMat(m.id)}>
                              {m.sigla || siglaAuto(m.nome)}
                            </button>
                          ))}
                        </div>
                        <strong style={{ fontSize: 14 }}>{materiaPicker.nome}</strong>
                        {(() => {
                          const prox = materiaPicker.aulas.find((a) => !onde.get(a.id)?.length);
                          return prox ? (
                            <button type="button" className="btn btn-ink btn-peq" style={{ marginLeft: 'auto' }} onClick={() => adicionar(dia, prox.id)}>
                              + Próxima fora do cronograma ({String(materiaPicker.aulas.indexOf(prox) + 1).padStart(2, '0')})
                            </button>
                          ) : null;
                        })()}
                      </div>
                      {materiaPicker.aulas.length === 0 ? (
                        <span className="muted" style={{ fontSize: 14 }}>Esta matéria não tem aulas. <a href={link('aulas/' + materiaPicker.id)}>Cadastrar</a></span>
                      ) : (
                        <div className="m-lista">
                          {materiaPicker.aulas.map((a, ai) => {
                            const ls = onde.get(a.id) ?? [];
                            const aqui = dia.itens.some((it) => it.aulaId === a.id);
                            return (
                              <button key={a.id} type="button" className={`m-opcao${ls.length ? ' usada' : ''}`} onClick={() => adicionar(dia, a.id)} disabled={aqui}>
                                <span className="mono" style={{ fontSize: 12 }}>{String(ai + 1).padStart(2, '0')}</span>
                                <span className="tit">{a.titulo}</span>
                                <span className="mono muted" style={{ fontSize: 11 }}>{fmtMin(a.min)}</span>
                                <span className="mono" style={{ fontSize: 11, color: ls.length ? 'var(--ink)' : 'var(--faint)' }}>{aqui ? 'neste dia' : ls.length ? ls.map(rotuloLugar).join(' ') : 'fora'}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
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
                {selRef.materia.nome} · aula {String(selRef.n).padStart(2, '0')}: {selRef.aula.titulo}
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
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span className="campo-rotulo">TIPO</span>
                <div className="grupo-seg" role="group" aria-label="Tipo">
                  {(['teoria', 'revisao'] as const).map((t) => (
                    <button key={t} type="button" className={(selInfo.item.tipo ?? 'teoria') === t ? 'on' : ''} onClick={() => mudar(t === 'revisao' ? 'Marcada como revisão' : 'Marcada como teoria', (x) => { const r = acharItem(x, selInfo.item.id); if (r) r.item.tipo = t === 'revisao' ? 'revisao' : undefined; })}>
                      {t === 'teoria' ? 'Teoria' : 'Revisão'}
                    </button>
                  ))}
                </div>
              </div>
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
                  mudar(`${selRef.materia.sigla || siglaAuto(selRef.materia.nome)} ${String(selRef.n).padStart(2, '0')} tirada de S${selInfo.s + 1}·D${selInfo.d + 1}`, (x) => {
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
