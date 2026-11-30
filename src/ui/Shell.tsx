import type { ReactNode } from 'react';
import { useLoja } from '../data/store';
import { MARCA } from '../data/montar';
import { link } from './rota';

export type Secao = 'agora' | 'semana' | 'cronograma' | 'mapa' | 'analytics' | 'dados' | 'montar' | 'aulas';

const MENU_ALUNA: [Secao, string, string][] = [
  ['agora', 'Agora', ''],
  ['semana', 'Semana', 'semana'],
  ['cronograma', 'Cronograma', 'cronograma'],
  ['mapa', 'Mapa', 'mapa'],
  ['analytics', 'Analytics', 'analytics'],
  ['dados', 'Dados', 'dados'],
];

const MENU_ADMIN: [Secao, string, string][] = [
  ['montar', 'Montar', 'montar'],
  ['aulas', 'Aulas', 'aulas'],
  ['cronograma', 'Cronograma', 'cronograma'],
  ['mapa', 'Mapa', 'mapa'],
  ['analytics', 'Analytics', 'analytics'],
  ['dados', 'Dados', 'dados'],
];

function Sync() {
  const { sync, github } = useLoja();
  if (!github) return <a className="sync" href={link('dados')}><i />só neste aparelho</a>;
  const txt = { local: 'só neste aparelho', carregando: 'carregando…', salvando: 'salvando…', salvo: 'salvo', erro: 'erro ao salvar', bloqueado: 'bloqueado' }[sync.estado];
  return (
    <a className={`sync ${sync.estado}`} href={link('dados')} title={sync.erro ?? undefined}>
      <i />
      {txt}
    </a>
  );
}

export function Shell({ secao, noite, children, semTopo }: { secao: Secao; noite?: boolean; children: ReactNode; semTopo?: boolean }) {
  const { tema, setTema, temSenha, desbloqueado, desbloquear, bloquear, papel } = useLoja();
  const classe = noite ? 'tela noite' : `tela papel${tema === 'escuro' ? ' escuro' : ''}`;
  const menu = papel === 'admin' ? MENU_ADMIN : papel === 'aluna' ? MENU_ALUNA : [];
  return (
    <div className={classe}>
      {!semTopo && (
        <header className="topo">
          <a className="marca" href={link('')}><i />{MARCA}</a>
          {papel === 'admin' && <span className="selo-admin">ADMIN</span>}
          <nav className="menu" aria-label="Seções">
            {menu.map(([k, nome, href]) => (
              <a key={k} href={link(href)} className={k === secao ? 'ativo' : ''}>{nome}</a>
            ))}
          </nav>
          <div className="direita">
            {papel && <Sync />}
            {temSenha && (
              <button type="button" className="btn-tema" onClick={() => (desbloqueado ? bloquear() : void desbloquear())} title={desbloqueado ? 'Bloquear: alterações e downloads voltam a pedir a senha' : 'Desbloquear com a senha'}>
                {desbloqueado ? 'BLOQUEAR' : 'DESBLOQUEAR'}
              </button>
            )}
            {!noite && (
              <button type="button" className="btn-tema" onClick={() => setTema(tema === 'escuro' ? 'claro' : 'escuro')}>
                {tema === 'escuro' ? 'MODO CLARO' : 'MODO ESCURO'}
              </button>
            )}
          </div>
        </header>
      )}
      {children}
      {menu.length > 0 && (
        <nav className="abas" aria-label="Seções">
          {menu.filter(([k]) => k !== 'analytics').map(([k, nome, href]) => (
            <a key={k} href={link(href)} className={k === secao ? 'ativo' : ''}>{nome}</a>
          ))}
        </nav>
      )}
    </div>
  );
}
