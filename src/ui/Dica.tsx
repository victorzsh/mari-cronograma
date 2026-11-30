import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { LinkAula } from '../data/model';

// Dicas das aulas: o admin escreve com uma formatação simples e a Mari lê
// num tooltip. A formatação vira elementos React (nunca HTML cru):
//   **negrito**  *itálico*  ~~riscado~~  ==marca-texto==  [texto](https://…)
//   # título    - item de lista    1. item numerado
//   linha em branco separa parágrafos.

const SO_WEB = /^https?:\/\//i;

// "site.com" vira "https://site.com"; só aceita http(s).
export function urlSegura(u: string): string | null {
  const t = u.trim();
  if (!t) return null;
  const c = SO_WEB.test(t) ? t : /^[\w-]+(\.[\w-]+)+/.test(t) ? `https://${t}` : null;
  if (!c) return null;
  try {
    return new URL(c).href;
  } catch {
    return null;
  }
}

const INLINE = /\*\*(.+?)\*\*|~~(.+?)~~|==(.+?)==|\*(.+?)\*|_(.+?)_|\[([^\]]+)\]\(([^)\s]+)\)|(https?:\/\/[^\s<]+[^\s<.,;:!?)])/g;

function inline(txt: string, k: string): ReactNode[] {
  const out: ReactNode[] = [];
  let ult = 0;
  let i = 0;
  for (const m of txt.matchAll(INLINE)) {
    if (m.index > ult) out.push(txt.slice(ult, m.index));
    const key = `${k}-${i++}`;
    const [, neg, ris, mar, ita, ita2, lt, lu, url] = m;
    if (neg) out.push(<strong key={key}>{inline(neg, key)}</strong>);
    else if (ris) out.push(<s key={key}>{inline(ris, key)}</s>);
    else if (mar) out.push(<mark key={key}>{inline(mar, key)}</mark>);
    else if (ita || ita2) out.push(<em key={key}>{inline(ita ?? ita2, key)}</em>);
    else {
      const href = urlSegura(lu ?? url);
      out.push(href ? <a key={key} href={href} target="_blank" rel="noopener noreferrer">{lt ? inline(lt, key) : url}</a> : m[0]);
    }
    ult = m.index + m[0].length;
  }
  if (ult < txt.length) out.push(txt.slice(ult));
  return out;
}

export function Formatado({ texto }: { texto: string }) {
  const blocos: ReactNode[] = [];
  const linhas = texto.replace(/\r/g, '').split('\n');
  let lista: { num: boolean; itens: string[] } | null = null;
  let par: string[] = [];
  const fecharPar = () => {
    if (!par.length) return;
    const k = `p${blocos.length}`;
    blocos.push(<p key={k}>{par.map((l, i) => <Fragment key={i}>{i > 0 && <br />}{inline(l, `${k}-${i}`)}</Fragment>)}</p>);
    par = [];
  };
  const fecharLista = () => {
    if (!lista) return;
    const k = `l${blocos.length}`;
    const itens = lista.itens.map((l, i) => <li key={i}>{inline(l, `${k}-${i}`)}</li>);
    blocos.push(lista.num ? <ol key={k}>{itens}</ol> : <ul key={k}>{itens}</ul>);
    lista = null;
  };
  for (const l of linhas) {
    const t = l.trim();
    const tit = /^#{1,3}\s+(.*)$/.exec(t);
    const ul = /^[-*•]\s+(.*)$/.exec(t);
    const ol = /^\d+[.)]\s+(.*)$/.exec(t);
    if (!t) {
      fecharPar();
      fecharLista();
    } else if (tit) {
      fecharPar();
      fecharLista();
      blocos.push(<h4 key={`h${blocos.length}`}>{inline(tit[1], `h${blocos.length}`)}</h4>);
    } else if (ul || ol) {
      fecharPar();
      const num = !!ol;
      if (lista && lista.num !== num) fecharLista();
      lista ??= { num, itens: [] };
      lista.itens.push((ul ?? ol)![1]);
    } else {
      fecharLista();
      par.push(t);
    }
  }
  fecharPar();
  fecharLista();
  return <div className="formatado">{blocos}</div>;
}

export const temDica = (dica?: string, links?: LinkAula[]) => !!(dica?.trim() || links?.length);

function Conteudo({ dica, links }: { dica?: string; links?: LinkAula[] }) {
  return (
    <>
      {dica?.trim() && <Formatado texto={dica} />}
      {!!links?.length && (
        <ul className="dica-links">
          {links.map((l, i) => {
            const href = urlSegura(l.url);
            return (
              <li key={i}>
                {href ? <a href={href} target="_blank" rel="noopener noreferrer">{l.titulo || new URL(href).hostname}</a> : l.titulo}
                {href && <span>{new URL(href).hostname.replace(/^www\./, '')}</span>}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

// Botão que abre as dicas num tooltip: passa o mouse (ou foca) para ver,
// clica para fixar aberto (no celular, toque abre e fecha).
// Com `aoClicar`, o clique faz outra coisa (o admin abre o editor) e o tooltip só aparece no hover.
export function Dica({
  dica,
  links,
  children,
  aoClicar,
  className,
  alinhar = 'esq',
}: {
  dica?: string;
  links?: LinkAula[];
  children?: ReactNode;
  aoClicar?: () => void;
  className?: string;
  alinhar?: 'esq' | 'dir';
}) {
  const [hover, setHover] = useState(false);
  const [fixo, setFixo] = useState(false);
  const [lado, setLado] = useState(alinhar);
  const [cima, setCima] = useState(false);
  const raiz = useRef<HTMLSpanElement>(null);
  const caixa = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const aberto = (hover || fixo) && temDica(dica, links);

  // Fecha ao clicar fora ou com Esc.
  useEffect(() => {
    if (!fixo) return;
    const fora = (e: PointerEvent) => !raiz.current?.contains(e.target as Node) && setFixo(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setFixo(false);
    document.addEventListener('pointerdown', fora);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', fora);
      document.removeEventListener('keydown', esc);
    };
  }, [fixo]);

  // Vira para o outro lado se for sair da tela.
  useLayoutEffect(() => {
    if (!aberto || !caixa.current) return;
    const r = caixa.current.getBoundingClientRect();
    if (lado === 'esq' && r.right > window.innerWidth - 8) setLado('dir');
    else if (lado === 'dir' && r.left < 8) setLado('esq');
    // Sem espaço embaixo e com mais espaço em cima: abre para cima.
    if (!cima) {
      const g = raiz.current!.getBoundingClientRect();
      if (r.bottom > window.innerHeight - 8 && g.top > window.innerHeight - g.bottom) setCima(true);
    }
  }, [aberto, lado, cima]);
  useEffect(() => {
    if (!aberto) setCima(false);
  }, [aberto]);

  const entrar = () => {
    window.clearTimeout(timer.current);
    setHover(true);
  };
  const sair = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setHover(false), 160);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const n = links?.length ?? 0;
  return (
    <span ref={raiz} className={`dica ${className ?? ''}`} onMouseEnter={entrar} onMouseLeave={sair} onFocus={entrar} onBlur={sair}>
      <button
        type="button"
        className={`dica-gatilho${fixo ? ' on' : ''}`}
        aria-expanded={aberto}
        onClick={() => (aoClicar ? aoClicar() : setFixo(!fixo))}
      >
        {children ?? (
          <>
            <span aria-hidden="true">✦</span> dicas{n > 0 && <span className="dica-n">{n} {n === 1 ? 'link' : 'links'}</span>}
          </>
        )}
      </button>
      {aberto && (
        <div ref={caixa} role="tooltip" className={`dica-caixa ${lado}${cima ? ' cima' : ''}`}>
          <Conteudo dica={dica} links={links} />
        </div>
      )}
    </span>
  );
}

// Editor do admin: barra de formatação + texto + prévia, e a lista de links.
type Marca = { antes: string; depois?: string; linha?: boolean; exemplo: string };
const BARRA: [string, string, Marca][] = [
  ['B', 'Negrito', { antes: '**', depois: '**', exemplo: 'negrito' }],
  ['I', 'Itálico', { antes: '*', depois: '*', exemplo: 'itálico' }],
  ['S', 'Riscado', { antes: '~~', depois: '~~', exemplo: 'riscado' }],
  ['▮', 'Marca-texto', { antes: '==', depois: '==', exemplo: 'importante' }],
  ['H', 'Título', { antes: '# ', linha: true, exemplo: 'Título' }],
  ['•', 'Lista', { antes: '- ', linha: true, exemplo: 'item' }],
  ['1.', 'Lista numerada', { antes: '1. ', linha: true, exemplo: 'passo' }],
  ['↗', 'Link no texto', { antes: '[', depois: '](https://)', exemplo: 'texto do link' }],
];

export function EditorDica({ valor, gravar }: { valor: string; gravar: (v: string) => void }) {
  const [v, setV] = useState(valor);
  const ta = useRef<HTMLTextAreaElement>(null);
  useEffect(() => setV(valor), [valor]);

  const aplicar = (m: Marca) => {
    const el = ta.current;
    if (!el) return;
    const { selectionStart: a, selectionEnd: b } = el;
    let novo: string;
    let selA: number;
    let selB: number;
    if (m.linha) {
      // Prefixa cada linha selecionada (ou a linha do cursor).
      const ini = v.lastIndexOf('\n', a - 1) + 1;
      const fimL = v.indexOf('\n', b);
      const fim = fimL < 0 ? v.length : fimL;
      const trecho = v.slice(ini, fim) || m.exemplo;
      const num = m.antes === '1. ';
      const feito = trecho.split('\n').map((l, i) => (num ? `${i + 1}. ` : m.antes) + l.replace(/^(#{1,3}\s+|[-*•]\s+|\d+[.)]\s+)/, '')).join('\n');
      novo = v.slice(0, ini) + feito + v.slice(fim);
      selA = ini;
      selB = ini + feito.length;
    } else {
      const sel = v.slice(a, b) || m.exemplo;
      novo = v.slice(0, a) + m.antes + sel + (m.depois ?? '') + v.slice(b);
      selA = a + m.antes.length;
      selB = selA + sel.length;
      if (m.antes === '[' && v.slice(a, b)) {
        // Com texto selecionado, deixa o cursor no endereço.
        selA = selB + 2;
        selB = selA + 8;
      }
    }
    setV(novo);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(selA, selB);
    });
  };

  return (
    <div className="dica-editor">
      <div className="dica-escrever">
        <div className="dica-barra" role="toolbar" aria-label="Formatação">
          {BARRA.map(([t, nome, m]) => (
            <button key={nome} type="button" title={nome} aria-label={nome} onMouseDown={(e) => e.preventDefault()} onClick={() => aplicar(m)} className={`fmt-${nome === 'Negrito' ? 'b' : nome === 'Itálico' ? 'i' : nome === 'Riscado' ? 's' : ''}`}>
              {t}
            </button>
          ))}
        </div>
        <textarea
          ref={ta}
          className="campo campo-largo dica-texto"
          aria-label="Descrição e dicas da aula"
          rows={7}
          placeholder={'O que cai, o que priorizar, pegadinhas…\n\nEx.: **Foco** em ==mitose x meiose==.\n- Revise o ciclo celular\n- Faça as questões da banca'}
          value={v}
          onChange={(e) => setV(e.target.value)}
          onBlur={() => v !== valor && gravar(v)}
          onKeyDown={(e) => {
            if (!(e.metaKey || e.ctrlKey)) return;
            const m = e.key === 'b' ? BARRA[0][2] : e.key === 'i' ? BARRA[1][2] : null;
            if (m) {
              e.preventDefault();
              aplicar(m);
            }
          }}
        />
        <span className="rotulo" style={{ fontSize: 10 }}>⌘B negrito · ⌘I itálico · salva ao sair do campo</span>
      </div>
      <div className="dica-previa">
        <span className="rotulo">COMO A MARI VÊ</span>
        {v.trim() ? <Formatado texto={v} /> : <span className="muted" style={{ fontSize: 13 }}>Sem descrição.</span>}
      </div>
    </div>
  );
}

export function EditorLinks({ links, gravar, rotulo = 'LINKS' }: { links: LinkAula[]; gravar: (l: LinkAula[]) => void; rotulo?: string }) {
  const [tit, setTit] = useState('');
  const [url, setUrl] = useState('');
  const [erro, setErro] = useState(false);
  const adicionar = () => {
    const href = urlSegura(url);
    if (!href) return setErro(true);
    gravar([...links, { titulo: tit.trim(), url: href }]);
    setTit('');
    setUrl('');
    setErro(false);
  };
  const mudar = (i: number, l: Partial<LinkAula>) => gravar(links.map((x, j) => (j === i ? { ...x, ...l } : x)));
  return (
    <div className="dica-linkedit">
      <span className="rotulo">{rotulo}</span>
      {links.map((l, i) => (
        <div key={i} className="dica-linkrow">
          <CampoBlur rotulo={`Nome do link ${i + 1}`} valor={l.titulo} placeholder="Nome (opcional)" gravar={(t) => mudar(i, { titulo: t.trim() })} />
          <CampoBlur
            rotulo={`Endereço do link ${i + 1}`}
            valor={l.url}
            placeholder="https://"
            mono
            gravar={(u) => {
              const href = urlSegura(u);
              if (href) mudar(i, { url: href });
            }}
          />
          <span style={{ display: 'flex' }}>
            <a className="btn btn-texto btn-peq" style={{ padding: '0 8px' }} href={urlSegura(l.url) ?? undefined} target="_blank" rel="noopener noreferrer" aria-label={`Abrir link ${i + 1}`}>↗</a>
            <button type="button" className="btn btn-texto btn-peq" style={{ padding: '0 8px' }} aria-label={`Tirar link ${i + 1}`} onClick={() => gravar(links.filter((_, j) => j !== i))}>✕</button>
          </span>
        </div>
      ))}
      <form
        className="dica-linkrow"
        onSubmit={(e) => {
          e.preventDefault();
          adicionar();
        }}
      >
        <input className="campo campo-largo" aria-label="Nome do novo link" placeholder="Nome (ex.: Videoaula, PDF, questões)" value={tit} onChange={(e) => setTit(e.target.value)} />
        <input
          className="campo campo-largo mono"
          aria-label="Endereço do novo link"
          aria-invalid={erro || undefined}
          placeholder="https://"
          value={url}
          style={erro ? { borderBottomColor: 'var(--erro)' } : undefined}
          onChange={(e) => {
            setUrl(e.target.value);
            setErro(false);
          }}
        />
        <button type="submit" className="btn btn-linha btn-peq" disabled={!url.trim()}>+ Link</button>
      </form>
      {erro && <span style={{ fontSize: 12, color: 'var(--erro)' }}>Endereço inválido. Use algo como https://site.com/pagina</span>}
    </div>
  );
}

function CampoBlur({ valor, gravar, rotulo, placeholder, mono }: { valor: string; gravar: (v: string) => void; rotulo: string; placeholder?: string; mono?: boolean }) {
  const [v, setV] = useState(valor);
  useEffect(() => setV(valor), [valor]);
  return (
    <input
      className={`campo campo-largo${mono ? ' mono' : ''}`}
      aria-label={rotulo}
      placeholder={placeholder}
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => v !== valor && gravar(v)}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
    />
  );
}
