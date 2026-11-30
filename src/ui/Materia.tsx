import { useDados, useLoja } from '../data/store';
import { estadoAulas, fmtMin, ondeEsta, pct } from '../data/logica';
import { nivel } from './Mapa';
import { Shell } from './Shell';
import { link } from './rota';

export function Materia({ id }: { id: string }) {
  const d = useDados();
  const { papel } = useLoja();
  const m = d.materias.find((x) => x.id === id);
  if (!m) {
    return (
      <Shell secao="mapa">
        <div className="miolo"><p>Matéria não encontrada. <a href={link('mapa')}>Voltar ao Mapa</a></p></div>
      </Shell>
    );
  }
  const est = estadoAulas(d);
  const es = m.aulas.map((a) => est.get(a.id)!);
  const feitas = es.filter((e) => e.feita).length;
  const q = es.reduce((s, e) => s + e.questoes, 0);
  const ac = es.reduce((s, e) => s + e.acertos, 0);
  const min = es.reduce((s, e) => s + e.min, 0);
  const prevista = m.aulas.reduce((s, a) => s + a.min, 0);
  const cols = '56px minmax(200px, 1fr) 120px 80px 80px 140px';

  return (
    <Shell secao="mapa">
      <div className="miolo">
        <header style={{ display: 'flex', flexWrap: 'wrap', gap: '12px 24px', alignItems: 'center', fontSize: 14 }}>
          <a href={link('mapa')} style={{ textDecoration: 'none', color: 'var(--muted)' }}>← Mapa</a>
          <span className="rotulo">{m.sigla} · {m.aulas.length} aulas · {fmtMin(prevista)} previstas</span>
          {papel === 'admin' && <a className="btn btn-linha btn-peq" style={{ marginLeft: 'auto' }} href={link('aulas/' + m.id)}>Editar aulas</a>}
        </header>

        <section style={{ display: 'flex', flexDirection: 'column', gap: 20, borderBottom: '2px solid var(--ink)', paddingBottom: 28 }}>
          <h1 className="titulo" style={{ fontSize: 72 }}>{m.nome}</h1>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {m.aulas.map((a, i) => {
              const e = es[i];
              const bom = nivel(e) === 'l3';
              const fora = !e.noCronograma.length;
              return (
                <span
                  key={a.id}
                  title={`${a.titulo}${fora ? ' · fora do cronograma' : ` · ${e.noCronograma.map(ondeEsta).join(', ')}`}`}
                  style={{
                    width: 64, height: 64, display: 'flex', alignItems: 'flex-end', padding: 6, fontFamily: 'var(--mono)', fontSize: 11,
                    background: bom ? 'var(--mark)' : e.feita ? 'var(--done)' : 'transparent',
                    color: bom ? '#141414' : e.feita ? 'var(--onDone)' : 'var(--muted)',
                    border: `1px ${fora && !e.feita ? 'dashed' : 'solid'} ${bom ? '#141414' : e.feita ? 'var(--done)' : 'var(--line)'}`,
                  }}
                >
                  {String(i + 1).padStart(2, '0')}
                </span>
              );
            })}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 40px', fontSize: 15 }}>
            <span><strong>{feitas} de {m.aulas.length}</strong> aulas estudadas</span>
            <span><strong>{fmtMin(min)}</strong> de estudo</span>
            <span><strong>{q}</strong> questões, <strong>{ac}</strong> acertos</span>
            {q > 0 && <span><strong>{pct(ac, q)}%</strong> de desempenho</span>}
          </div>
        </section>

        <section aria-label="Aulas" style={{ overflowX: 'auto' }}>
          <div className="lista-linha rotulo" style={{ gridTemplateColumns: cols, minWidth: 760, minHeight: 0, paddingBottom: 8, borderBottom: '1px solid var(--ink)' }}>
            <span>AULA</span><span>TÍTULO</span><span>NO CRONOGRAMA</span><span style={{ textAlign: 'right' }}>QUESTÕES</span><span style={{ textAlign: 'right' }}>ACERTOS</span><span style={{ textAlign: 'right' }}>DESEMPENHO</span>
          </div>
          {m.aulas.map((a, i) => {
            const e = es[i];
            const p = e.questoes ? pct(e.acertos, e.questoes) : null;
            return (
              <div key={a.id} className="lista-linha" style={{ gridTemplateColumns: cols, minWidth: 760 }}>
                <span className="mono" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span aria-hidden="true" style={{ width: 10, height: 10, background: e.feita ? 'var(--done)' : 'transparent', border: '1px solid var(--done)' }} />
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span>{a.titulo} <span className="mono muted" style={{ fontSize: 11 }}>{fmtMin(a.min)}</span></span>
                <span className="mono" style={{ fontSize: 12, display: 'flex', flexWrap: 'wrap', gap: '2px 8px' }}>
                  {e.noCronograma.length ? e.noCronograma.map((t) => (
                    <a key={t.key} href={link('cronograma/' + t.key)} style={{ color: t.feita ? 'var(--ink)' : 'var(--muted)' }}>{ondeEsta(t)}{t.tipo === 'revisao' ? ' rev' : ''}</a>
                  )) : <span className="muted">fora</span>}
                </span>
                <span className="mono" style={{ textAlign: 'right' }}>{e.questoes || '—'}</span>
                <span className="mono" style={{ textAlign: 'right' }}>{e.questoes ? e.acertos : '—'}</span>
                <span className="mono" style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 10, fontSize: 13 }}>
                  <span style={{ width: 80, height: 8, background: 'var(--track)' }}>
                    <span style={{ display: 'block', height: 8, width: `${p ?? 0}%`, background: p !== null && p >= 70 ? 'var(--mark)' : 'var(--chart)' }} />
                  </span>
                  <span style={{ width: 40, textAlign: 'right' }}>{p === null ? '—' : `${p}%`}</span>
                </span>
              </div>
            );
          })}
          {m.aulas.length === 0 && <div className="vazio" style={{ marginTop: 16 }}>Esta matéria ainda não tem aulas.</div>}
        </section>
      </div>
    </Shell>
  );
}
