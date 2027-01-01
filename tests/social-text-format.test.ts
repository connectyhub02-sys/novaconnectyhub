import { describe, expect, it } from 'vitest';
import { convertText, textStyle, toggleLines, toggleMark } from '@/lib/social/text-format';

describe('formatação do texto', () => {
  it('escolhe o formato que o lugar mostra', () => {
    expect([textStyle(['whatsapp_groups', 'whatsapp_status']), textStyle(['youtube']), textStyle(['instagram']), textStyle(['whatsapp_groups', 'instagram'])]).toEqual(['whatsapp', 'youtube', 'letters', 'letters']);
  });
  it('liga e desliga no WhatsApp, linha por linha e sem prender os espaços', () => {
    expect(toggleMark('Oi você ', 'bold', 'whatsapp')).toBe('*Oi você* '); expect(toggleMark('*Oi você*', 'bold', 'whatsapp')).toBe('Oi você');
    expect(toggleMark('um\n\ndois', 'strike', 'whatsapp')).toBe('~um~\n\n~dois~'); expect(toggleMark('a', 'strike', 'youtube')).toBe('-a-');
  });
  it('troca as letras nas outras redes, com acento, e volta ao texto original', () => {
    const text = 'Promoção 50% já! veja #promo https://a.com/Abc @loja';
    for (const mark of ['bold', 'italic', 'strike'] as const) {
      const on = toggleMark(text, mark, 'letters');
      expect(on).not.toBe(text); expect(on).toContain('#promo'); expect(on).toContain('https://a.com/Abc'); expect(on).toContain('@loja'); expect(toggleMark(on, mark, 'letters')).toBe(text);
    }
    expect(toggleMark('Ab1', 'bold', 'letters')).toBe('𝗔𝗯𝟭'); expect(toggleMark(toggleMark('Ab', 'bold', 'letters'), 'italic', 'letters')).toBe('𝘼𝙗');
  });
  it('leva a formatação de um lugar para o outro', () => {
    const wa = '*Oferta de verão* só _hoje_ por ~99~ 49\n- frete grátis';
    const ig = convertText(wa, 'whatsapp', 'letters');
    expect(ig).not.toMatch(/[*_~]/); expect(ig).toContain('• frete grátis'); expect(convertText(ig, 'letters', 'whatsapp')).toBe(wa);
    expect(convertText('guarda-chuva 2*3*4 nome_do_arquivo', 'whatsapp', 'letters')).toBe('guarda-chuva 2*3*4 nome_do_arquivo');
  });
  it('faz lista e citação', () => {
    expect(toggleLines('a\nb', 'list', 'whatsapp')).toBe('- a\n- b'); expect(toggleLines('- a\n- b', 'list', 'whatsapp')).toBe('a\nb'); expect(toggleLines('a', 'quote', 'whatsapp')).toBe('> a'); expect(toggleLines('a', 'list', 'letters')).toBe('• a');
  });
});
