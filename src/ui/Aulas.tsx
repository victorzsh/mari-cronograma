import { useState } from 'react';
import { useLoja } from '../data/store';
import type { Cronograma } from '../data/model';
import { novoId } from '../data/model';
import { siglaAuto } from '../data/montar';
import { fmtMin } from '../data/logica';
import { Shell } from './Shell';
import { ir, link } from './rota';
import { CampoMin, CampoTexto, lerMin, lugares, rotuloLugar, tirarAulas } from './admin';
import { Dica, EditorDica, EditorLinks, temDica } from './Dica';

const PADRAO_MIN = 60;

// "Título; 50" ou "Título - 1h30" ou só "Título" (uma por linha).
function lerColagem(txt: string, padrao: number): { titulo: string; min: number }[] {
  return txt
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const m = /^(.*?)\s*[;\t|]\s*([\dhm:\s]+(?:min)?)\s*$/i.exec(l) ?? /^(.*?)\s+[-–]\s+(\d+\s*(?:h\s*\d*|min|m)?)\s*$/i.exec(l);
      const min = m ? lerMin(m[2]) : null;
      return { titulo: (m && min ? m[1] : l).replace(/^\d+[.)-]\s*/, ''), min: min ?? padrao };
    });
}

export function Aulas({ id }: { id?: string }) {
  const { cronograma, alterarCronograma } = useLoja();
  const c = cronograma!;
  const onde = lugares(c);
  const m = c.materias.find((x) => x.id === id) ?? c.materias[0];
  const total = c.materias.reduce((s, x) => s + x.aulas.length, 0);
  const [colar, setColar] = useState('');
  const [verColar, setVerColar] = useState(false);
  const [editando, setEditando] = useState<string | null>(null);
  const mudar = (msg: string, fn: (c: Cronograma) => void) => alterarCronograma(msg, fn);

  const novaMateria = () => {
    const nid = novoId();
    mudar('Matéria criada', (x) => { x.materias.push({ id: nid, nome: 'Nova matéria', sigla: 'NM', aulas: [] }); });
    ir('aulas/' + nid);
  };

  const comMateria = (fn: (mm: Cronograma['materias'][number]) => void) => (x: Cronograma) => {
    const mm = x.materias.find((y) => y.id === m!.id);
    if (mm) fn(mm);
  };

  const ultimoMin = m?.aulas[m.aulas.length - 1]?.min ?? PADRAO_MIN;
  const colagem = verColar ? lerColagem(colar, ultimoMin) : [];
  const usadas = m ? m.aulas.filter((a) => onde.get(a.id)?.length).length : 0;

  return (
    <Shell secao="aulas">
      <div className="miolo">
        <section className="cabeca">
          <span className="numerao">{total}</span>
          <p>aulas em {c.materias.length} {c.materias.length === 1 ? 'matéria' : 'matérias'}. Cada quadrado é uma aula; cheio, já está no cronograma.</p>
          <button type="button" className="btn btn-ink btn-peq fim" onClick={novaMateria}>+ Nova matéria</button>
        </section>

        {c.materias.length === 0 ? (
          <div className="vazio">Nenhuma matéria ainda. Comece por uma, por exemplo “Citologia”, e cadastre as aulas dela.</div>
        ) : (
          <div className="tab-rolagem">
            <section className="tab-grupo" style={{ minWidth: 720 }}>
              {c.materias.map((x) => {
                const n = x.aulas.filter((a) => onde.get(a.id)?.length).length;
                return (
                  <div key={x.id} className={`tab-linha m-linha${x.id === m?.id ? ' on' : ''}`} style={{ gridTemplateColumns: '56px 220px minmax(0, 1fr) 64px 64px' }}>
                    <span className="mono" style={{ fontSize: 12 }}>{x.sigla || siglaAuto(x.nome)}</span>
                    <a className="nome" href={link('aulas/' + x.id)}>{x.nome}</a>
                    <span className="quadros">
                      {x.aulas.map((a, i) => (
                        <span key={a.id} className={`q${onde.get(a.id)?.length ? ' feito' : ''}`} title={`${i + 1}. ${a.titulo}`} />
                      ))}
                    </span>
                    <span className="num">{n}/{x.aulas.length}</span>
                    <span className="num muted">{fmtMin(x.aulas.reduce((s, a) => s + a.min, 0))}</span>
                  </div>
                );
              })}
            </section>
          </div>
        )}

        {m && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: 20, borderTop: '2px solid var(--ink)', paddingTop: 20 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px 32px', alignItems: 'flex-end' }}>
              <label className="campo-rotulo" style={{ flex: '1 1 320px' }}>
                MATÉRIA
                <CampoTexto
                  rotulo="Nome da matéria"
                  valor={m.nome}
                  style={{ fontSize: 28, fontWeight: 600, height: 52, letterSpacing: '-.02em' }}
                  gravar={(v) => v.trim() && mudar(`Matéria renomeada: ${v.trim()}`, comMateria((mm) => {
                    const sigAntiga = siglaAuto(mm.nome);
                    mm.nome = v.trim();
                    // Sigla automática acompanha o nome; a escolhida à mão fica.
                    if (!mm.sigla || mm.sigla === sigAntiga || mm.sigla === 'NM') mm.sigla = siglaAuto(mm.nome);
                  }))}
                />
              </label>
              <label className="campo-rotulo">
                SIGLA
                <CampoTexto
                  rotulo="Sigla"
                  valor={m.sigla}
                  className="campo"
                  style={{ width: 80, textAlign: 'left', textTransform: 'uppercase' }}
                  gravar={(v) => mudar('Sigla trocada', comMateria((mm) => { mm.sigla = v.trim().toUpperCase().slice(0, 4) || siglaAuto(mm.nome); }))}
                />
              </label>
              <span className="mono muted" style={{ fontSize: 12, paddingBottom: 10 }}>{m.aulas.length} aulas · {usadas} no cronograma · {fmtMin(m.aulas.reduce((s, a) => s + a.min, 0))}</span>
              <span style={{ display: 'flex', gap: 4, paddingBottom: 4 }}>
                {(() => {
                  const i = c.materias.indexOf(m);
                  const trocar = (j: number) => mudar('Matérias reordenadas', (x) => { const ms = x.materias; [ms[i], ms[j]] = [ms[j], ms[i]]; });
                  return (
                    <>
                      <button type="button" className="btn btn-texto btn-peq" disabled={i === 0} aria-label="Subir matéria" onClick={() => trocar(i - 1)}>↑</button>
                      <button type="button" className="btn btn-texto btn-peq" disabled={i === c.materias.length - 1} aria-label="Descer matéria" onClick={() => trocar(i + 1)}>↓</button>
                    </>
                  );
                })()}
                <button
                  type="button"
                  className="btn btn-texto btn-peq"
                  onClick={() => {
                    const n = m.aulas.reduce((s, a) => s + (onde.get(a.id)?.length ?? 0), 0);
                    if (!confirm(`Apagar ${m.nome} e as ${m.aulas.length} aulas dela?${n ? ` Ela sai também de ${n} lugares do cronograma.` : ''} O que a Mari já registrou fica guardado.`)) return;
                    const ids = new Set(m.aulas.map((a) => a.id));
                    mudar(`Matéria apagada: ${m.nome}`, (x) => {
                      x.materias = x.materias.filter((y) => y.id !== m.id);
                      for (const s of x.semanas) for (const d of s.dias) d.itens = tirarAulas(d.itens, (id) => ids.has(id));
                    });
                    ir('aulas');
                  }}
                >
                  Apagar matéria
                </button>
              </span>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <div className="lista-linha rotulo m-aula" style={{ minHeight: 0, paddingBottom: 8, borderBottom: '1px solid var(--ink)' }}>
                <span>Nº</span><span>TÍTULO</span><span style={{ textAlign: 'right' }}>MIN</span><span>NO CRONOGRAMA</span><span />
              </div>
              {m.aulas.map((a, i) => {
                const ls = onde.get(a.id) ?? [];
                const trocar = (j: number) => mudar('Aulas reordenadas', comMateria((mm) => { [mm.aulas[i], mm.aulas[j]] = [mm.aulas[j], mm.aulas[i]]; }));
                const comAula = (fn: (aa: Cronograma['materias'][number]['aulas'][number]) => void) =>
                  comMateria((mm) => { const aa = mm.aulas.find((y) => y.id === a.id); if (aa) fn(aa); });
                const aberto = editando === a.id;
                const n = a.links?.length ?? 0;
                return (
                  <div key={a.id} className={`m-aula-bloco${aberto ? ' on' : ''}`}>
                  <div className="lista-linha m-aula">
                    <span className="mono" style={{ fontSize: 12 }}>{String(i + 1).padStart(2, '0')}</span>
                    <CampoTexto
                      rotulo={`Título da aula ${i + 1}`}
                      valor={a.titulo}
                      style={{ height: 36, fontSize: 15 }}
                      gravar={(v) => v.trim() && mudar('Aula renomeada', comMateria((mm) => { mm.aulas[i].titulo = v.trim(); }))}
                    />
                    <CampoMin rotulo={`Duração da aula ${i + 1} em minutos`} valor={a.min} gravar={(v) => v && mudar('Duração da aula', comMateria((mm) => { mm.aulas[i].min = v; }))} />
                    <span className="mono" style={{ fontSize: 11, display: 'flex', flexWrap: 'wrap', gap: '2px 8px' }}>
                      {ls.length ? ls.map((l) => <a key={l.itemId} href={link(`montar/${l.semana}`)}>{rotuloLugar(l)}</a>) : <span style={{ color: 'var(--faint)' }}>fora</span>}
                    </span>
                    <span style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center' }}>
                      <Dica dica={aberto ? undefined : a.dica} links={aberto ? undefined : a.links} alinhar="dir" aoClicar={() => setEditando(aberto ? null : a.id)} className={`m-dica${aberto ? ' on' : ''}${temDica(a.dica, a.links) ? ' cheia' : ''}`}>
                        <span aria-hidden="true">✦</span> {aberto ? 'fechar' : temDica(a.dica, a.links) ? `dicas${n ? ` · ${n}` : ''}` : '+ dicas'}
                      </Dica>
                      <button type="button" className="btn btn-texto btn-peq" style={{ padding: '0 8px' }} disabled={i === 0} aria-label={`Subir aula ${i + 1}`} onClick={() => trocar(i - 1)}>↑</button>
                      <button type="button" className="btn btn-texto btn-peq" style={{ padding: '0 8px' }} disabled={i === m.aulas.length - 1} aria-label={`Descer aula ${i + 1}`} onClick={() => trocar(i + 1)}>↓</button>
                      <button
                        type="button"
                        className="btn btn-texto btn-peq"
                        style={{ padding: '0 8px' }}
                        aria-label={`Apagar aula ${i + 1}`}
                        onClick={() => {
                          if (!confirm(`Apagar a aula ${i + 1}, “${a.titulo}”?${ls.length ? ` Ela sai também de ${ls.map(rotuloLugar).join(', ')}.` : ''}`)) return;
                          mudar(`Aula apagada: ${a.titulo}`, (x) => {
                            const mm = x.materias.find((y) => y.id === m.id);
                            if (mm) mm.aulas = mm.aulas.filter((y) => y.id !== a.id);
                            for (const s of x.semanas) for (const d of s.dias) d.itens = tirarAulas(d.itens, (id) => id === a.id);
                          });
                        }}
                      >
                        ✕
                      </button>
                    </span>
                  </div>
                  {aberto && (
                    <div className="m-dicas">
                      <EditorDica valor={a.dica ?? ''} gravar={(v) => mudar('Dicas da aula', comAula((aa) => { if (v.trim()) aa.dica = v.trimEnd(); else delete aa.dica; }))} />
                      <EditorLinks links={a.links ?? []} gravar={(l) => mudar('Links da aula', comAula((aa) => { if (l.length) aa.links = l; else delete aa.links; }))} />
                    </div>
                  )}
                  </div>
                );
              })}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <button
                type="button"
                className="btn btn-linha btn-peq"
                onClick={() => mudar(`Aula ${m.aulas.length + 1} em ${m.nome}`, comMateria((mm) => { mm.aulas.push({ id: novoId(), titulo: `Aula ${mm.aulas.length + 1}`, min: ultimoMin }); }))}
              >
                + Aula
              </button>
              <button type="button" className="btn btn-texto btn-peq" onClick={() => setVerColar(!verColar)}>{verColar ? 'Fechar' : 'Colar várias de uma vez'}</button>
            </div>

            {verColar && (
              <div className="m-picker">
                <label className="campo-rotulo">
                  UMA AULA POR LINHA · DURAÇÃO OPCIONAL DEPOIS DE “;” (SEM ELA, {ultimoMin} MIN)
                  <textarea
                    className="campo campo-largo"
                    rows={8}
                    style={{ height: 'auto', padding: 10, border: '1px solid var(--line)', fontSize: 14, lineHeight: 1.5, resize: 'vertical' }}
                    placeholder={'Membrana plasmática; 50\nTransporte através da membrana; 1h10\nCitoesqueleto'}
                    value={colar}
                    onChange={(e) => setColar(e.target.value)}
                  />
                </label>
                {colagem.length > 0 && (
                  <span className="muted" style={{ fontSize: 13 }}>
                    {colagem.length} aulas, {fmtMin(colagem.reduce((s, x) => s + x.min, 0))} no total. Primeira: “{colagem[0].titulo}”, {colagem[0].min} min.
                  </span>
                )}
                <button
                  type="button"
                  className="btn btn-ink btn-peq"
                  style={{ alignSelf: 'flex-start' }}
                  disabled={!colagem.length}
                  onClick={() => {
                    mudar(`${colagem.length} aulas em ${m.nome}`, comMateria((mm) => { for (const x of colagem) mm.aulas.push({ id: novoId(), ...x }); }));
                    setColar('');
                    setVerColar(false);
                  }}
                >
                  Adicionar {colagem.length || ''} aulas
                </button>
              </div>
            )}
          </section>
        )}
      </div>
    </Shell>
  );
}
