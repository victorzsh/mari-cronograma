import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Formatado, urlSegura } from './Dica';

const html = (t: string) => renderToStaticMarkup(<Formatado texto={t} />);

describe('dicas', () => {
  it('formata negrito, itálico, marca-texto e links', () => {
    expect(html('**Foco** em *mitose* e ==meiose==')).toContain('<strong>Foco</strong> em <em>mitose</em> e <mark>meiose</mark>');
    expect(html('[vídeo](youtube.com/x)')).toContain('href="https://youtube.com/x"');
    expect(html('veja https://a.com/b.')).toContain('href="https://a.com/b"');
  });
  it('monta listas, títulos e parágrafos', () => {
    const h = html('# Prioridades\n- um\n- dois\n\n1. a\n2. b\nfim');
    expect(h).toContain('<h4>Prioridades</h4><ul><li>um</li><li>dois</li></ul><ol><li>a</li><li>b</li></ol><p>fim</p>');
  });
  it('nunca vira HTML cru nem link perigoso', () => {
    expect(html('<img src=x onerror=alert(1)>')).not.toContain('<img');
    expect(html('[x](javascript:alert(1))')).not.toContain('href');
    expect(urlSegura('javascript:alert(1)')).toBeNull();
    expect(urlSegura('site.com.br/pdf')).toBe('https://site.com.br/pdf');
  });
});
