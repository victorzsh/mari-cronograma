import { useEffect, useState } from 'react';
import { useLoja } from '../data/store';
import type { Papel } from '../data/store';
import type { Cronograma, Progresso } from '../data/model';
import type { Versao } from '../data/github';
import { extrair } from '../data/montar';
import { baixar } from './baixar';
import { SENHA_MINIMA } from '../data/seguranca';
import { Shell } from './Shell';
import { link } from './rota';

function quando(iso: string): string {
  const d = new Date(iso);
  const hojeStr = new Date().toDateString();
  const ontem = new Date(Date.now() - 86400000).toDateString();
  const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === hojeStr) return `hoje ${hora}`;
  if (d.toDateString() === ontem) return `ontem ${hora}`;
  return `${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} ${hora}`;
}

function Linha({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="lista-linha" style={{ gridTemplateColumns: '140px minmax(0, 1fr)', fontSize: 15, padding: '6px 0' }}>
      <span className="muted">{rotulo}</span>
      <span>{children}</span>
    </div>
  );
}

type Msg = { ok: boolean; txt: string } | null;

function Conectar() {
  const { conectar, temSenha, papel } = useLoja();
  const [quem, setQuem] = useState<Papel>(papel ?? 'aluna');
  const [repo, setRepo] = useState('');
  const [token, setToken] = useState('');
  const [senha, setSenha] = useState('');
  const [repetir, setRepetir] = useState('');
  const [redefinir, setRedefinir] = useState(false);
  const admin = (papel ?? quem) === 'admin';
  // A senha da Mari é criada pelo admin; ela só digita. O admin cria a dele aqui.
  const nova = admin && (!temSenha || redefinir);
  const [msg, setMsg] = useState<Msg>(null);
  const [ocupado, setOcupado] = useState(false);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    const m = /^(?:https?:\/\/github\.com\/)?([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/.exec(repo.trim());
    if (!m) return setMsg({ ok: false, txt: 'Use o formato usuario/repositorio.' });
    if (nova && senha.length < SENHA_MINIMA) return setMsg({ ok: false, txt: `A senha precisa ter pelo menos ${SENHA_MINIMA} caracteres.` });
    if (nova && senha !== repetir) return setMsg({ ok: false, txt: 'As duas senhas não são iguais.' });
    setOcupado(true);
    setMsg(null);
    try {
      setMsg({ ok: true, txt: await conectar({ dono: m[1], repo: m[2], token: token.trim() }, senha, admin && redefinir, papel ?? quem) });
      setToken('');
      setSenha('');
      setRepetir('');
    } catch (err) {
      setMsg({ ok: false, txt: err instanceof Error ? err.message : String(err) });
    } finally {
      setOcupado(false);
    }
  };

  return (
    <form onSubmit={enviar} style={{ display: 'flex', flexDirection: 'column', gap: 18, borderTop: '2px solid var(--ink)', paddingTop: 18 }}>
      {!papel && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span className="campo-rotulo">QUEM USA ESTE APARELHO</span>
          <div className="grupo-seg" role="group" aria-label="Quem usa este aparelho" style={{ alignSelf: 'flex-start' }}>
            <button type="button" className={quem === 'aluna' ? 'on' : ''} onClick={() => setQuem('aluna')}>Mari</button>
            <button type="button" className={quem === 'admin' ? 'on' : ''} onClick={() => setQuem('admin')}>Admin</button>
          </div>
        </div>
      )}
      {admin ? (
        <ol style={{ margin: 0, paddingLeft: 20, fontSize: 15, lineHeight: 1.6, color: 'var(--text2)' }}>
          <li>No GitHub, crie um repositório <strong>privado</strong> e vazio (ex.: <span className="mono" style={{ fontSize: 13 }}>mari-dados</span>).</li>
          <li>
            Crie um <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">token de acesso “fine-grained”</a> só
            para esse repositório, com a permissão <strong>Contents: Read and write</strong>.
          </li>
          <li>Cole os dois aqui com a sua senha de admin. O token fica neste navegador cifrado pela senha.</li>
          <li>Depois, em “Senha da Mari”, crie a senha dela. No aparelho dela, ela usa o mesmo repositório e token com essa senha.</li>
        </ol>
      ) : (
        <p style={{ margin: 0, fontSize: 15, lineHeight: 1.6, color: 'var(--text2)', maxWidth: 560 }}>
          O repositório, o token e a sua senha quem passa é o admin. Depois de conectar, o cronograma aparece aqui e o seu progresso passa a ser salvo no GitHub.
        </p>
      )}
      <label className="campo-rotulo">
        REPOSITÓRIO
        <input className="campo" placeholder="usuario/mari-dados" value={repo} onChange={(e) => setRepo(e.target.value)} required autoComplete="off" />
      </label>
      <label className="campo-rotulo">
        TOKEN
        <input className="campo" type="password" placeholder="github_pat_…" value={token} onChange={(e) => setToken(e.target.value)} required autoComplete="off" />
      </label>
      <label className="campo-rotulo">
        {nova ? 'SENHA DE ADMIN (NOVA)' : admin ? 'SENHA DE ADMIN' : 'SUA SENHA'}
        <input className="campo" type="password" value={senha} onChange={(e) => setSenha(e.target.value)} required autoComplete={nova ? 'new-password' : 'current-password'} />
      </label>
      {nova && (
        <label className="campo-rotulo">
          REPITA A SENHA
          <input className="campo" type="password" value={repetir} onChange={(e) => setRepetir(e.target.value)} required autoComplete="new-password" />
        </label>
      )}
      {admin && (
        <label style={{ display: 'flex', gap: 10, fontSize: 14, alignItems: 'flex-start', cursor: 'pointer', lineHeight: 1.4 }}>
          <input type="checkbox" checked={redefinir} onChange={(e) => setRedefinir(e.target.checked)} style={{ width: 18, height: 18, margin: '1px 0 0', accentColor: 'var(--ink)' }} />
          Esqueci a senha: definir uma nova (o token comprova que o repositório é seu)
        </label>
      )}
      <button type="submit" className="btn btn-ink" disabled={ocupado} style={{ alignSelf: 'flex-start' }}>{ocupado ? 'Conectando…' : 'Conectar'}</button>
      {msg && <p className={msg.ok ? 'ok-txt' : 'erro-txt'} style={{ margin: 0 }}>{msg.txt}</p>}
    </form>
  );
}

function SenhaDaMari() {
  const { definirSenhaAluna, alunaTemSenha, github } = useLoja();
  const [aberto, setAberto] = useState(false);
  const [nova, setNova] = useState('');
  const [repetir, setRepetir] = useState('');
  const [msg, setMsg] = useState<Msg>(null);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nova.length < SENHA_MINIMA) return setMsg({ ok: false, txt: `Use pelo menos ${SENHA_MINIMA} caracteres.` });
    if (nova !== repetir) return setMsg({ ok: false, txt: 'As duas senhas não são iguais.' });
    try {
      await definirSenhaAluna(nova);
      setMsg({ ok: true, txt: 'Senha dela salva no repositório. No aparelho dela: Dados › Mari › repositório, token e esta senha.' });
      setAberto(false);
      setNova('');
      setRepetir('');
    } catch (err) {
      setMsg({ ok: false, txt: err instanceof Error ? err.message : String(err) });
    }
  };

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <span className="rotulo">Senha da Mari</span>
      <span className="muted" style={{ fontSize: 13, maxWidth: 560, lineHeight: 1.45 }}>
        {!github
          ? 'Conecte o GitHub primeiro: a senha dela fica no repositório, junto com a sua.'
          : alunaTemSenha
            ? 'Ela já tem senha. Trocar aqui vale para o próximo login dela; quem já está conectada segue até bloquear.'
            : 'Ela ainda não tem senha. Crie uma para ela entrar no aparelho dela.'}
      </span>
      {github && (
        <button type="button" className="btn btn-linha btn-peq" style={{ alignSelf: 'flex-start' }} onClick={() => setAberto(!aberto)}>
          {alunaTemSenha ? 'Redefinir senha dela' : 'Criar senha dela'}
        </button>
      )}
      {aberto && (
        <form onSubmit={enviar} style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 360 }}>
          <label className="campo-rotulo">SENHA DELA<input className="campo" type="password" autoComplete="new-password" value={nova} onChange={(e) => setNova(e.target.value)} required /></label>
          <label className="campo-rotulo">REPITA<input className="campo" type="password" autoComplete="new-password" value={repetir} onChange={(e) => setRepetir(e.target.value)} required /></label>
          <button type="submit" className="btn btn-ink btn-peq" style={{ alignSelf: 'flex-start' }}>Salvar senha dela</button>
        </form>
      )}
      {msg && <p className={msg.ok ? 'ok-txt' : 'erro-txt'} style={{ margin: 0 }}>{msg.txt}</p>}
    </section>
  );
}

function TrocarSenha() {
  const { temSenha, trocarSenha, desbloqueado, bloquear, papel } = useLoja();
  const [aberto, setAberto] = useState(false);
  const [atual, setAtual] = useState('');
  const [nova, setNova] = useState('');
  const [repetir, setRepetir] = useState('');
  const [msg, setMsg] = useState<Msg>(null);
  if (!temSenha) return null;

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nova.length < SENHA_MINIMA) return setMsg({ ok: false, txt: `Use pelo menos ${SENHA_MINIMA} caracteres.` });
    if (nova !== repetir) return setMsg({ ok: false, txt: 'As duas senhas não são iguais.' });
    try {
      await trocarSenha(atual, nova);
      setMsg({ ok: true, txt: 'Senha trocada. Use a nova senha em todos os aparelhos.' });
      setAberto(false);
      setAtual('');
      setNova('');
      setRepetir('');
    } catch (err) {
      setMsg({ ok: false, txt: err instanceof Error ? err.message : String(err) });
    }
  };

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <span className="rotulo">{papel === 'admin' ? 'Sua senha de admin' : 'Sua senha'}</span>
      <span className="muted" style={{ fontSize: 13, maxWidth: 560, lineHeight: 1.45 }}>
        Sem a senha dá para ver tudo, mas não alterar nem baixar arquivos.
      </span>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        <button type="button" className="btn btn-linha btn-peq" onClick={() => setAberto(!aberto)}>Trocar senha</button>
        {desbloqueado && <button type="button" className="btn btn-texto btn-peq" onClick={bloquear}>Bloquear agora</button>}
      </div>
      {aberto && (
        <form onSubmit={enviar} style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 360 }}>
          <label className="campo-rotulo">SENHA ATUAL<input className="campo" type="password" autoComplete="current-password" value={atual} onChange={(e) => setAtual(e.target.value)} required /></label>
          <label className="campo-rotulo">NOVA SENHA<input className="campo" type="password" autoComplete="new-password" value={nova} onChange={(e) => setNova(e.target.value)} required /></label>
          <label className="campo-rotulo">REPITA A NOVA SENHA<input className="campo" type="password" autoComplete="new-password" value={repetir} onChange={(e) => setRepetir(e.target.value)} required /></label>
          <button type="submit" className="btn btn-ink btn-peq" style={{ alignSelf: 'flex-start' }}>Salvar nova senha</button>
        </form>
      )}
      {msg && <p className={msg.ok ? 'ok-txt' : 'erro-txt'} style={{ margin: 0 }}>{msg.txt}</p>}
    </section>
  );
}

export function DadosTela() {
  const loja = useLoja();
  const { dados, cronograma, github, sync, papel } = loja;
  const [versoes, setVersoes] = useState<Versao[] | null>(null);
  const [aviso, setAviso] = useState<Msg>(null);
  const admin = papel === 'admin';

  useEffect(() => {
    if (!github || !loja.desbloqueado) return setVersoes(null);
    loja.versoes().then(setVersoes, () => setVersoes([]));
    // Recarrega a lista quando um salvamento termina.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [github, sync.em, loja.desbloqueado]);

  const baixarJson = async () => {
    if (!(await loja.desbloquear('Para baixar o backup.'))) return;
    const progresso = dados ? extrair(dados, { versao: 1, atualizadoEm: dados.atualizadoEm, itens: {}, sessao: null, notas: [] }) : null;
    baixar(`mari-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ cronograma, progresso }, null, 1), 'application/json');
  };

  const importarJson = async (f: File | undefined) => {
    if (!f) return;
    try {
      const b = JSON.parse(await f.text()) as { cronograma?: Cronograma; progresso?: Progresso };
      const qual = admin ? 'o cronograma' : 'o seu progresso';
      if (!confirm(`Substituir ${qual} por este backup? A versão atual continua no histórico do GitHub.`)) return;
      await loja.importarBackup(b, `Backup importado: ${f.name}`);
      setAviso({ ok: true, txt: 'Backup importado.' });
    } catch (e) {
      setAviso({ ok: false, txt: e instanceof Error ? e.message : String(e) });
    }
  };

  const restaurar = async (v: Versao) => {
    if (!confirm(`Voltar ${admin ? 'o cronograma' : 'o seu progresso'} para a versão de ${quando(v.data)}? A versão atual continua no histórico.`)) return;
    if (!(await loja.desbloquear('Para restaurar uma versão.'))) return;
    try {
      await loja.restaurar(v);
      setAviso({ ok: true, txt: 'Versão restaurada.' });
    } catch (e) {
      setAviso({ ok: false, txt: e instanceof Error ? e.message : String(e) });
    }
  };

  const estado = github
    ? { local: 'Só neste aparelho', carregando: 'Carregando…', salvando: 'Salvando…', salvo: sync.em ? `Salvo às ${new Date(sync.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : 'Salvo', erro: `Erro: ${sync.erro}`, bloqueado: 'Bloqueado: digite a senha para sincronizar' }[sync.estado]
    : 'Só neste aparelho';

  return (
    <Shell secao="dados">
      <div className="miolo">
        <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h1 className="titulo">{admin ? 'Dados' : 'Seus dados'}</h1>
          <p style={{ margin: 0, fontSize: 17, lineHeight: 1.45, color: 'var(--text2)', maxWidth: 640 }}>
            Tudo fica num repositório privado no GitHub. O admin escreve o <span className="mono" style={{ fontSize: 14 }}>cronograma.json</span>; a Mari, o{' '}
            <span className="mono" style={{ fontSize: 14 }}>progresso.json</span>. Cada salvamento vira uma versão, e qualquer uma pode ser restaurada.
          </p>
        </section>

        {github ? (
          <section style={{ display: 'flex', flexDirection: 'column', borderTop: '2px solid var(--ink)' }}>
            <Linha rotulo="Este aparelho"><strong>{admin ? 'Admin' : 'Mari'}</strong></Linha>
            <Linha rotulo="Repositório"><span className="mono" style={{ fontSize: 13 }}>{github.dono}/{github.repo}</span></Linha>
            <Linha rotulo="Arquivos"><span className="mono" style={{ fontSize: 13 }}>cronograma.json · progresso.json · acesso.json</span></Linha>
            <Linha rotulo="Estado"><span className={sync.estado === 'erro' ? 'erro-txt' : ''}>{estado}</span></Linha>
            <div style={{ display: 'flex', gap: 10, paddingTop: 14 }}>
              <button type="button" className="btn btn-linha btn-peq" onClick={() => void loja.salvarAgora()}>Salvar agora</button>
              <button type="button" className="btn btn-texto btn-peq" onClick={() => confirm('Desconectar este aparelho do GitHub? Os dados continuam lá e aqui.') && loja.desconectar()}>
                Desconectar
              </button>
            </div>
          </section>
        ) : (
          <Conectar />
        )}

        {admin && <SenhaDaMari />}

        {papel && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <span className="rotulo">Backup</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <button type="button" className="btn btn-linha" disabled={!cronograma} onClick={() => void baixarJson()}>Baixar .json</button>
              <label className="btn btn-texto" style={{ cursor: 'pointer' }}>
                Importar backup .json
                <input type="file" accept=".json,application/json" style={{ display: 'none' }} onChange={(e) => void importarJson(e.target.files?.[0])} />
              </label>
            </div>
            <span className="muted" style={{ fontSize: 13, maxWidth: 560, lineHeight: 1.45 }}>
              O .json traz o cronograma e o progresso juntos. Ao importar, {admin ? 'só o cronograma é substituído' : 'só o seu progresso é substituído'}.
            </span>
            {aviso && <p className={aviso.ok ? 'ok-txt' : 'erro-txt'} style={{ margin: 0 }}>{aviso.txt}</p>}
          </section>
        )}

        <TrocarSenha />

        {github && (
          <section aria-label="Versões salvas" style={{ display: 'flex', flexDirection: 'column' }}>
            <div className="rotulo" style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: 10, borderBottom: '2px solid var(--ink)', color: 'var(--ink)' }}>
              <span>Versões {admin ? 'do cronograma' : 'do seu progresso'}</span>
              <span className="muted">últimas {versoes?.length ?? 0}</span>
            </div>
            {versoes === null && (loja.desbloqueado
              ? <span className="muted" style={{ padding: '14px 0' }}>Carregando…</span>
              : <button type="button" className="btn btn-linha btn-peq" style={{ alignSelf: 'flex-start', marginTop: 14 }} onClick={() => void loja.desbloquear('Para ver as versões salvas.')}>Desbloquear para ver as versões</button>)}
            {versoes?.map((v, i) => (
              <div key={v.sha} className="lista-linha" style={{ gridTemplateColumns: '96px minmax(0, 1fr) auto', minHeight: 48 }}>
                <span className="mono muted" style={{ fontSize: 12 }}>{quando(v.data)}</span>
                <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{v.mensagem.split('\n')[0]}</span>
                {i === 0 ? <span className="mono muted" style={{ fontSize: 11 }}>atual</span> : (
                  <button type="button" className="btn-texto" style={{ fontSize: 13, color: 'var(--muted)', textDecoration: 'underline' }} onClick={() => void restaurar(v)}>Restaurar</button>
                )}
              </div>
            ))}
          </section>
        )}

        {papel && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: 10, borderTop: '1px solid var(--line)', paddingTop: 18 }}>
            <span className="muted" style={{ fontSize: 13, maxWidth: 560, lineHeight: 1.45 }}>
              Trocar de papel ou usar outro repositório: apague os dados deste aparelho. O que está no GitHub não é tocado.
            </span>
            <button
              type="button"
              className="btn btn-texto btn-peq"
              style={{ alignSelf: 'flex-start' }}
              onClick={async () => {
                const aviso = github ? 'Apagar os dados deste aparelho? Eles continuam no GitHub.' : 'Apagar os dados deste aparelho? Eles não estão no GitHub e serão perdidos.';
                if (confirm(aviso)) {
                  await loja.esquecerAparelho();
                  location.hash = '#/';
                }
              }}
            >
              Apagar dados deste aparelho
            </button>
          </section>
        )}
        {dados && !admin && <a href={link('analytics')} className="muted" style={{ fontSize: 14 }}>Abrir Analytics</a>}
      </div>
    </Shell>
  );
}
