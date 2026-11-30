import type { Cronograma, Progresso } from './model';
import type { Acesso, Cifra } from './seguranca';

// Cópia neste aparelho: funciona sem internet e abre na hora.
// O token do GitHub só fica aqui cifrado pela senha, nunca em texto puro.

export type Papel = 'admin' | 'aluna';

export interface GithubLocal {
  dono: string;
  repo: string;
  token: Cifra;
}

// acesso.json: um verificador de senha por papel. Cada aparelho é de um papel só.
export interface AcessoApp {
  v: 1;
  admin: Acesso | null;
  aluna: Acesso | null;
}

const K_CRON = 'mari:cronograma';
const K_PROG = 'mari:progresso';
const K_PENDENTE = 'mari:pendente';
const K_GITHUB = 'mari:github';
const K_ACESSO = 'mari:acesso';
const K_PAPEL = 'mari:papel';
const K_TEMA = 'mari:tema';

function ler<T>(k: string): T | null {
  try {
    const v = localStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : null;
  } catch {
    return null;
  }
}

function gravar(k: string, v: unknown) {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* armazenamento indisponível */
  }
}

export const local = {
  cronograma: () => ler<Cronograma>(K_CRON),
  salvarCronograma: (c: Cronograma | null) => gravar(K_CRON, c),
  progresso: () => ler<Progresso>(K_PROG),
  salvarProgresso: (p: Progresso | null) => gravar(K_PROG, p),
  pendente: () => ler<string[]>(K_PENDENTE) ?? [],
  salvarPendente: (msgs: string[]) => gravar(K_PENDENTE, msgs.length ? msgs : null),
  github: () => {
    const g = ler<GithubLocal>(K_GITHUB);
    return g && typeof g.token === 'object' ? g : null;
  },
  salvarGithub: (c: GithubLocal | null) => gravar(K_GITHUB, c),
  acesso: () => ler<AcessoApp>(K_ACESSO),
  salvarAcesso: (a: AcessoApp | null) => gravar(K_ACESSO, a),
  papel: () => {
    const p = ler<string>(K_PAPEL);
    return p === 'admin' || p === 'aluna' ? (p as Papel) : null;
  },
  salvarPapel: (p: Papel | null) => gravar(K_PAPEL, p),
  tema: () => (ler<string>(K_TEMA) === 'escuro' ? 'escuro' : 'claro') as 'claro' | 'escuro',
  salvarTema: (t: 'claro' | 'escuro') => gravar(K_TEMA, t),
};

// IndexedDB: se você pedir para lembrar, a chave desbloqueada por algumas
// horas. A chave é um CryptoKey não exportável: dá para usar neste
// navegador, mas não para copiar.
function db(): Promise<IDBDatabase> {
  return new Promise((ok, erro) => {
    const r = indexedDB.open('mari-cronograma', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('arquivos');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => erro(r.error);
  });
}

async function idbLer<T>(k: string): Promise<T | null> {
  try {
    const d = await db();
    return await new Promise((ok) => {
      const r = d.transaction('arquivos').objectStore('arquivos').get(k);
      r.onsuccess = () => ok((r.result as T) ?? null);
      r.onerror = () => ok(null);
    });
  } catch {
    return null;
  }
}

async function idbGravar(k: string, v: unknown): Promise<void> {
  try {
    const d = await db();
    await new Promise<void>((ok) => {
      const tx = d.transaction('arquivos', 'readwrite');
      if (v === null) tx.objectStore('arquivos').delete(k);
      else tx.objectStore('arquivos').put(v, k);
      tx.oncomplete = () => ok();
      tx.onerror = () => ok();
    });
  } catch {
    /* sem IndexedDB */
  }
}

export async function chaveLembrada(): Promise<CryptoKey | null> {
  const r = await idbLer<{ chave: CryptoKey; expira: number }>('chave');
  if (!r) return null;
  if (r.expira < Date.now()) {
    await idbGravar('chave', null);
    return null;
  }
  return r.chave;
}

export const lembrarChave = (chave: CryptoKey | null, horas = 8) =>
  idbGravar('chave', chave ? { chave, expira: Date.now() + horas * 3600_000 } : null);

export async function apagarTudo(): Promise<void> {
  for (const k of [K_CRON, K_PROG, K_PENDENTE, K_GITHUB, K_ACESSO, K_PAPEL]) gravar(k, null);
  await idbGravar('chave', null);
}
