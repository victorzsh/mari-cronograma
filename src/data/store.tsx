import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Cronograma, Dados, Progresso } from './model';
import { apagarTudo, chaveLembrada, lembrarChave, local, type AcessoApp, type GithubLocal, type Papel } from './local';
import * as gh from './github';
import { cifrar, conferir, criarAcesso, decifrar, type Acesso } from './seguranca';
import { cronogramaVazio, extrair, montar, progressoVazio } from './montar';

export type { Papel };
export type EstadoSync = 'local' | 'carregando' | 'salvando' | 'salvo' | 'erro' | 'bloqueado';

export interface Pedido {
  modo: 'desbloquear' | 'criar';
  motivo?: string;
}

interface Loja {
  dados: Dados | null;
  cronograma: Cronograma | null;
  papel: Papel | null;
  pronto: boolean;
  sync: { estado: EstadoSync; em: number | null; erro: string | null };
  github: { dono: string; repo: string } | null;
  tema: 'claro' | 'escuro';
  setTema: (t: 'claro' | 'escuro') => void;

  // Senha
  temSenha: boolean;
  alunaTemSenha: boolean;
  desbloqueado: boolean;
  pedido: Pedido | null;
  desbloquear: (motivo?: string) => Promise<boolean>;
  responder: (senha: string, lembrar: boolean) => Promise<string | null>;
  cancelarPedido: () => void;
  criarSenha: (senha: string) => Promise<void>;
  trocarSenha: (atual: string, nova: string) => Promise<void>;
  definirSenhaAluna: (senha: string) => Promise<void>;
  bloquear: () => void;
  esquecerAparelho: () => Promise<void>;
  comecarComoAdmin: () => Promise<boolean>;

  // Só a aluna: registra estudo (o que muda vai para progresso.json).
  alterar: (mensagem: string, fn: (d: Dados) => void) => void;
  // Só o admin: muda o cronograma (cronograma.json).
  alterarCronograma: (mensagem: string, fn: (c: Cronograma) => void) => void;
  importarBackup: (b: { cronograma?: Cronograma; progresso?: Progresso }, mensagem: string) => Promise<void>;
  conectar: (cfg: gh.ConfigGitHub, senha: string, redefinir: boolean, papel: Papel) => Promise<string>;
  desconectar: () => void;
  versoes: () => Promise<gh.Versao[]>;
  restaurar: (v: gh.Versao) => Promise<void>;
  salvarAgora: () => Promise<void>;
}

const Ctx = createContext<Loja | null>(null);

export function useLoja(): Loja {
  const l = useContext(Ctx);
  if (!l) throw new Error('useLoja fora do Provedor');
  return l;
}

export function useDados(): Dados {
  const { dados } = useLoja();
  if (!dados) throw new Error('Sem dados');
  return dados;
}

const arquivoDe = (p: Papel) => (p === 'admin' ? gh.ARQ_CRONOGRAMA : gh.ARQ_PROGRESSO);
const acessoVazio = (): AcessoApp => ({ v: 1, admin: null, aluna: null });

export function Provedor({ children }: { children: ReactNode }) {
  const [cron, setCron] = useState<Cronograma | null>(() => local.cronograma());
  const [prog, setProg] = useState<Progresso>(() => local.progresso() ?? progressoVazio());
  const [papel, setPapel] = useState<Papel | null>(() => local.papel());
  const [ghLocal, setGhLocal] = useState<GithubLocal | null>(() => local.github());
  const [acesso, setAcesso] = useState<AcessoApp | null>(() => local.acesso());
  const [chave, setChave] = useState<CryptoKey | null>(null);
  const [pronto, setPronto] = useState(false);
  const [sync, setSync] = useState<Loja['sync']>({ estado: 'local', em: null, erro: null });
  const [tema, setTemaState] = useState(local.tema());
  const [pedido, setPedido] = useState<Pedido | null>(null);

  const dados = useMemo(() => montar(cron, prog), [cron, prog]);

  const cronRef = useRef(cron);
  const progRef = useRef(prog);
  const dadosRef = useRef(dados);
  const papelRef = useRef(papel);
  const githubRef = useRef<gh.ConfigGitHub | null>(null); // só existe desbloqueado
  const chaveRef = useRef<CryptoKey | null>(null);
  const shaRef = useRef<Record<string, string | null>>({});
  const timer = useRef<number | null>(null);
  const salvando = useRef(false);
  const esperando = useRef<((ok: boolean) => void)[]>([]);
  cronRef.current = cron;
  progRef.current = prog;
  dadosRef.current = dados;
  papelRef.current = papel;
  chaveRef.current = chave;

  const usarCron = (c: Cronograma | null) => {
    cronRef.current = c;
    setCron(c);
    local.salvarCronograma(c);
  };
  const usarProg = (p: Progresso) => {
    progRef.current = p;
    setProg(p);
    local.salvarProgresso(p);
  };
  const meu = (): Cronograma | Progresso | null => (papelRef.current === 'admin' ? cronRef.current : progRef.current);

  // Envia o arquivo deste aparelho (cronograma do admin ou progresso da aluna).
  const enviar = useCallback(async () => {
    const cfg = githubRef.current;
    const p = papelRef.current;
    const obj = meu();
    const msgs = local.pendente();
    if (!cfg || !p || !obj || msgs.length === 0) return;
    if (salvando.current) {
      agendar(2000);
      return;
    }
    salvando.current = true;
    setSync((s) => ({ ...s, estado: 'salvando', erro: null }));
    try {
      const arq = arquivoDe(p);
      const mensagem = msgs.length === 1 ? msgs[0] : `${msgs[msgs.length - 1]} (+${msgs.length - 1})\n\n${msgs.join('\n')}`;
      shaRef.current[arq] = await gh.gravarJson(cfg, arq, obj, mensagem, shaRef.current[arq] ?? null);
      const depois = local.pendente();
      local.salvarPendente(depois.slice(msgs.length));
      setSync({ estado: depois.length > msgs.length ? 'salvando' : 'salvo', em: Date.now(), erro: null });
      if (depois.length > msgs.length) agendar(1500);
    } catch (e) {
      setSync((s) => ({ ...s, estado: 'erro', erro: e instanceof Error ? e.message : String(e) }));
      agendar(30000);
    } finally {
      salvando.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const agendar = useCallback(
    (ms = 1500) => {
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => void enviar(), ms);
    },
    [enviar],
  );

  const pendurar = useCallback(
    (mensagem: string) => {
      if (local.github()) {
        local.salvarPendente([...local.pendente(), mensagem]);
        agendar();
      }
    },
    [agendar],
  );

  const aplicarCron = useCallback(
    (c: Cronograma, mensagem: string) => {
      c.atualizadoEm = new Date().toISOString();
      usarCron(c);
      pendurar(mensagem);
    },
    [pendurar],
  );

  const aplicarProg = useCallback(
    (p: Progresso, mensagem: string) => {
      p.atualizadoEm = new Date().toISOString();
      usarProg(p);
      pendurar(mensagem);
    },
    [pendurar],
  );

  // Traz os dois arquivos do GitHub. O deste aparelho: se há mudanças não
  // enviadas, elas vencem. O do outro papel: vence o mais novo.
  const puxar = useCallback(async () => {
    const cfg = githubRef.current;
    const p = papelRef.current;
    if (!cfg || !p) return;
    const [rc, rp] = await Promise.all([gh.lerJson<Cronograma>(cfg, gh.ARQ_CRONOGRAMA), gh.lerJson<Progresso>(cfg, gh.ARQ_PROGRESSO)]);
    shaRef.current[gh.ARQ_CRONOGRAMA] = rc?.sha ?? null;
    shaRef.current[gh.ARQ_PROGRESSO] = rp?.sha ?? null;
    const meuRemoto = p === 'admin' ? rc : rp;
    const outroRemoto = p === 'admin' ? rp : rc;
    if (outroRemoto) {
      if (p === 'admin') {
        const r = outroRemoto.dados as Progresso;
        if (r.atualizadoEm >= progRef.current.atualizadoEm) usarProg(r);
      } else {
        const r = outroRemoto.dados as Cronograma;
        if (!cronRef.current || r.atualizadoEm >= cronRef.current.atualizadoEm) usarCron(r);
      }
    }
    if (local.pendente().length > 0) return enviar();
    if (meuRemoto) {
      if (p === 'admin') {
        const r = meuRemoto.dados as Cronograma;
        if (!cronRef.current || r.atualizadoEm >= cronRef.current.atualizadoEm) usarCron(r);
      } else {
        const r = meuRemoto.dados as Progresso;
        if (r.atualizadoEm >= progRef.current.atualizadoEm) usarProg(r);
      }
      setSync({ estado: 'salvo', em: Date.now(), erro: null });
    } else if (meu()) {
      local.salvarPendente(['Primeira cópia']);
      await enviar();
    } else setSync({ estado: 'salvo', em: Date.now(), erro: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enviar]);

  // Com a chave em mãos: decifra o token e liga a sincronização.
  const abrirCom = useCallback(
    async (k: CryptoKey) => {
      chaveRef.current = k;
      setChave(k);
      const g = local.github();
      if (!g) return;
      try {
        githubRef.current = { dono: g.dono, repo: g.repo, token: await decifrar(k, g.token) };
        setSync((s) => ({ ...s, estado: 'carregando' }));
        await puxar();
      } catch (e) {
        setSync({ estado: 'erro', em: null, erro: e instanceof Error ? e.message : String(e) });
      }
    },
    [puxar],
  );

  const bloquear = useCallback(() => {
    chaveRef.current = null;
    githubRef.current = null;
    setChave(null);
    void lembrarChave(null);
    if (local.github()) setSync((s) => ({ ...s, estado: 'bloqueado' }));
  }, []);

  useEffect(() => {
    (async () => {
      const k = local.acesso() ? await chaveLembrada() : null;
      if (k) await abrirCom(k);
      else if (local.github()) setSync({ estado: 'bloqueado', em: null, erro: null });
      setPronto(true);
    })();
    const aoVoltar = () => {
      if (document.visibilityState === 'visible' && githubRef.current) void puxar().catch(() => undefined);
    };
    const aoSair = (e: BeforeUnloadEvent) => {
      if (githubRef.current && local.pendente().length > 0) e.preventDefault();
    };
    document.addEventListener('visibilitychange', aoVoltar);
    window.addEventListener('beforeunload', aoSair);
    return () => {
      document.removeEventListener('visibilitychange', aoVoltar);
      window.removeEventListener('beforeunload', aoSair);
    };
  }, [puxar, abrirCom]);

  // Admin num repositório ainda sem cronograma: cria um vazio para as telas
  // de montar abrirem. Só depois de confirmar com o GitHub que lá não há
  // nenhum (estado "salvo" após puxar) ou sem GitHub, para nunca sobrescrever
  // um cronograma que ainda não chegou.
  useEffect(() => {
    if (pronto && papel === 'admin' && !cron && (sync.estado === 'salvo' || (sync.estado === 'local' && !ghLocal))) {
      aplicarCron(cronogramaVazio(), 'Cronograma criado');
    }
  }, [pronto, papel, cron, sync.estado, ghLocal, aplicarCron]);

  const minhaSenha = (): Acesso | null => {
    const p = papelRef.current;
    return p ? local.acesso()?.[p] ?? null : null;
  };

  const desbloquear = useCallback((motivo?: string): Promise<boolean> => {
    if (chaveRef.current) return Promise.resolve(true);
    return new Promise((ok) => {
      esperando.current.push(ok);
      setPedido({ modo: minhaSenha() ? 'desbloquear' : 'criar', motivo });
    });
  }, []);

  const resolverPedido = (ok: boolean) => {
    const fila = esperando.current;
    esperando.current = [];
    setPedido(null);
    fila.forEach((f) => f(ok));
  };

  // Grava o verificador de um papel, aqui e (se conectado) no acesso.json,
  // sem mexer no do outro papel.
  const gravarAcesso = async (p: Papel, a: Acesso, mensagem: string) => {
    const cfg = githubRef.current;
    let base = local.acesso() ?? acessoVazio();
    let sha: string | null = null;
    if (cfg) {
      const r = await gh.lerJson<AcessoApp>(cfg, gh.ARQ_ACESSO);
      if (r) {
        base = { ...acessoVazio(), ...r.dados };
        sha = r.sha;
      }
    }
    const novo: AcessoApp = { ...base, [p]: a };
    if (cfg) await gh.gravarJson(cfg, gh.ARQ_ACESSO, novo, mensagem, sha);
    local.salvarAcesso(novo);
    setAcesso(novo);
    return novo;
  };

  const criarSenha = useCallback(
    async (senha: string) => {
      const p = papelRef.current;
      if (!p) throw new Error('Escolha antes quem usa este aparelho.');
      const { acesso: a, chave: k } = await criarAcesso(senha);
      // Se já havia GitHub (com o token decifrado em memória), recifra o token com a chave nova.
      const cfg = githubRef.current;
      if (cfg) {
        const g = { dono: cfg.dono, repo: cfg.repo, token: await cifrar(k, cfg.token) };
        local.salvarGithub(g);
        setGhLocal(g);
      }
      await gravarAcesso(p, a, p === 'admin' ? 'Senha do admin definida' : 'Senha da aluna definida');
      await lembrarChave(k);
      await abrirCom(k);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [abrirCom],
  );

  const alterar = useCallback(
    (mensagem: string, fn: (d: Dados) => void) => {
      if (papelRef.current !== 'aluna') return;
      if (!chaveRef.current) {
        void desbloquear().then((ok) => ok && alterar(mensagem, fn));
        return;
      }
      const atual = dadosRef.current;
      if (!atual) return;
      const novo = structuredClone(atual);
      fn(novo);
      aplicarProg(extrair(novo, progRef.current), mensagem);
    },
    [aplicarProg, desbloquear],
  );

  const alterarCronograma = useCallback(
    (mensagem: string, fn: (c: Cronograma) => void) => {
      if (papelRef.current !== 'admin') return;
      if (!chaveRef.current) {
        void desbloquear().then((ok) => ok && alterarCronograma(mensagem, fn));
        return;
      }
      const novo = structuredClone(cronRef.current ?? cronogramaVazio());
      fn(novo);
      aplicarCron(novo, mensagem);
    },
    [aplicarCron, desbloquear],
  );

  const loja: Loja = useMemo(
    () => ({
      dados,
      cronograma: cron,
      papel,
      pronto,
      sync,
      github: ghLocal ? { dono: ghLocal.dono, repo: ghLocal.repo } : null,
      tema,
      setTema: (t) => {
        local.salvarTema(t);
        setTemaState(t);
      },

      temSenha: !!(papel && acesso?.[papel]),
      alunaTemSenha: !!acesso?.aluna,
      desbloqueado: !!chave,
      pedido,
      desbloquear,
      responder: async (senha, lembrar) => {
        const a = minhaSenha();
        if (!a) return 'Nenhuma senha definida.';
        const k = await conferir(senha, a);
        if (!k) return 'Senha incorreta.';
        if (lembrar) await lembrarChave(k);
        chaveRef.current = k;
        setChave(k);
        resolverPedido(true);
        await abrirCom(k);
        return null;
      },
      cancelarPedido: () => resolverPedido(false),
      criarSenha: async (senha) => {
        await criarSenha(senha);
        resolverPedido(true);
      },
      trocarSenha: async (atual, nova) => {
        const a = minhaSenha();
        const k0 = a ? await conferir(atual, a) : null;
        if (!k0) throw new Error('A senha atual não confere.');
        // O token precisa estar decifrado para ser recifrado com a senha nova.
        const g = local.github();
        if (g && !githubRef.current) githubRef.current = { dono: g.dono, repo: g.repo, token: await decifrar(k0, g.token) };
        await criarSenha(nova);
      },
      definirSenhaAluna: async (senha) => {
        if (papelRef.current !== 'admin') throw new Error('Só o admin define a senha da aluna.');
        if (!(await desbloquear('Para definir a senha dela.'))) return;
        if (!githubRef.current) throw new Error('Conecte o GitHub antes: a senha dela fica no repositório.');
        const { acesso: a } = await criarAcesso(senha);
        await gravarAcesso('aluna', a, 'Senha da aluna definida pelo admin');
      },
      bloquear,
      esquecerAparelho: async () => {
        await apagarTudo();
        chaveRef.current = null;
        githubRef.current = null;
        cronRef.current = null;
        papelRef.current = null;
        setChave(null);
        setAcesso(null);
        setGhLocal(null);
        setCron(null);
        setProg(progressoVazio());
        progRef.current = progressoVazio();
        setPapel(null);
        setPedido(null);
        setSync({ estado: 'local', em: null, erro: null });
      },
      comecarComoAdmin: async () => {
        local.salvarPapel('admin');
        papelRef.current = 'admin';
        setPapel('admin');
        const ok = await desbloquear('Esta senha protege o cronograma: só quem sabe consegue alterar.');
        if (!ok) {
          local.salvarPapel(null);
          papelRef.current = null;
          setPapel(null);
          return false;
        }
        if (!cronRef.current) aplicarCron(cronogramaVazio(), 'Cronograma criado');
        return true;
      },

      alterar,
      alterarCronograma,
      importarBackup: async (b, mensagem) => {
        if (!(await desbloquear('Para importar o backup.'))) return;
        if (papelRef.current === 'admin') {
          if (!b.cronograma || !Array.isArray(b.cronograma.semanas)) throw new Error('Este .json não tem um cronograma.');
          aplicarCron(structuredClone(b.cronograma), mensagem);
        } else {
          if (!b.progresso || typeof b.progresso.itens !== 'object') throw new Error('Este .json não tem progresso.');
          aplicarProg(structuredClone(b.progresso), mensagem);
        }
      },

      conectar: async (cfg, senha, redefinir, papelPedido) => {
        const p = papelRef.current ?? papelPedido;
        const { privado } = await gh.verificar(cfg);
        const remoto = await gh.lerJson<AcessoApp>(cfg, gh.ARQ_ACESSO);
        const doRepo = remoto?.dados[p] ?? null;
        const daqui = local.acesso()?.[p] ?? null;
        let a: Acesso;
        let k: CryptoKey;
        if (redefinir) {
          ({ acesso: a, chave: k } = await criarAcesso(senha));
        } else if (doRepo) {
          const kr = await conferir(senha, doRepo);
          if (!kr) throw new Error('A senha não confere com a deste repositório. Se esqueceu, marque “Esqueci a senha”.');
          a = doRepo;
          k = kr;
        } else if (daqui) {
          const kl = await conferir(senha, daqui);
          if (!kl) throw new Error('A senha não confere com a deste aparelho.');
          a = daqui;
          k = kl;
        } else if (p === 'admin') {
          ({ acesso: a, chave: k } = await criarAcesso(senha));
        } else {
          throw new Error('Ainda não há senha para a Mari neste repositório. O admin define em Dados › Senha da Mari.');
        }
        const acessoNovo: AcessoApp = { ...acessoVazio(), ...remoto?.dados, ...local.acesso(), [p]: a };
        if (remoto?.dados) for (const outro of ['admin', 'aluna'] as const) if (outro !== p) acessoNovo[outro] = remoto.dados[outro] ?? acessoNovo[outro];
        if (redefinir || !doRepo) await gh.gravarJson(cfg, gh.ARQ_ACESSO, acessoNovo, redefinir ? 'Senha redefinida' : 'Senha definida', remoto?.sha ?? null);

        const g: GithubLocal = { dono: cfg.dono, repo: cfg.repo, token: await cifrar(k, cfg.token) };
        local.salvarPapel(p);
        local.salvarAcesso(acessoNovo);
        local.salvarGithub(g);
        papelRef.current = p;
        setPapel(p);
        setAcesso(acessoNovo);
        setGhLocal(g);
        githubRef.current = cfg;
        chaveRef.current = k;
        setChave(k);
        await lembrarChave(k);
        shaRef.current = {};
        await puxar();
        const resultado = p === 'admin'
          ? 'Conectado. O cronograma fica salvo no GitHub.'
          : cronRef.current ? 'Conectado. Seu cronograma chegou.' : 'Conectado, mas o admin ainda não publicou o cronograma.';
        setSync({ estado: 'salvo', em: Date.now(), erro: null });
        return privado ? resultado : resultado + ' Atenção: o repositório é público.';
      },
      desconectar: () => {
        local.salvarGithub(null);
        githubRef.current = null;
        setGhLocal(null);
        setSync({ estado: 'local', em: null, erro: null });
      },
      versoes: async () => (githubRef.current && papelRef.current ? gh.versoes(githubRef.current, arquivoDe(papelRef.current)) : []),
      restaurar: async (v) => {
        const cfg = githubRef.current;
        const p = papelRef.current;
        if (!cfg || !p) return;
        const msg = `Restaurada a versão de ${new Date(v.data).toLocaleString('pt-BR')}`;
        if (p === 'admin') {
          const r = await gh.lerJson<Cronograma>(cfg, gh.ARQ_CRONOGRAMA, v.sha);
          if (!r) throw new Error('Versão não encontrada.');
          aplicarCron(r.dados, msg);
        } else {
          const r = await gh.lerJson<Progresso>(cfg, gh.ARQ_PROGRESSO, v.sha);
          if (!r) throw new Error('Versão não encontrada.');
          aplicarProg(r.dados, msg);
        }
      },
      salvarAgora: () => enviar(),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dados, cron, papel, pronto, sync, ghLocal, tema, acesso, chave, pedido, alterar, alterarCronograma, aplicarCron, aplicarProg, enviar, abrirCom, bloquear, desbloquear, criarSenha],
  );

  return <Ctx.Provider value={loja}>{children}</Ctx.Provider>;
}
