import { describe, it, expect } from 'vitest';
import { sanitizeHtml } from './sanitize';

describe('sanitizeHtml', () => {
  it('should strip script tags', () => {
    const input = '<p>Hello</p><script>alert("xss")</script>';
    const output = sanitizeHtml(input);
    expect(output).not.toContain('<script>');
    expect(output).toBe('<p>Hello</p>');
  });

  it('should strip event handlers', () => {
    const input = '<img src="x" onerror="alert(1)">';
    const output = sanitizeHtml(input);
    expect(output).not.toContain('onerror');
    expect(output).toBe('<img src="x">');
  });

  it('should allow legitimate Markdown-like tags', () => {
    const input = '<h1>Title</h1><p>Paragraph with <b>bold</b> and <i>italics</i>.</p>';
    const output = sanitizeHtml(input);
    expect(output).toBe(input);
  });

  it('should allow links with safe hrefs', () => {
    const input = '<a href="https://example.com">Link</a>';
    const output = sanitizeHtml(input);
    expect(output).toBe(input);
  });

  it('should keep the number an ordered list starts from', () => {
    expect(sanitizeHtml('<ol start="7"><li>Sette</li></ol>')).toBe('<ol start="7"><li>Sette</li></ol>');
  });

  it('should strip javascript: links', () => {
    const input = '<a href="javascript:alert(1)">Link</a>';
    const output = sanitizeHtml(input);
    expect(output).not.toContain('javascript:');
  });

  it("preserves table appearance CSS custom properties in style attributes", () => {
    const input = '<table style="--table-padding: 16px; --table-border-color: #ff0000" data-border-style="none"><tbody><tr><td>Cell</td></tr></tbody></table>';
    const output = sanitizeHtml(input);
    expect(output).toContain('--table-padding: 16px');
    expect(output).toContain('data-border-style="none"');
  });

  // Document import (docx, odt, rtf, html) runs its HTML through this function
  // before converting it to Markdown, with images still pointing at placeholders.
  it('keeps import image placeholders and drops active content around them', () => {
    const input =
      '<p><img src="__IMPORT_IMG__image1.png" alt="Fig" onerror="alert(1)"></p>' +
      '<iframe src="https://example.com"></iframe>' +
      '<table><tfoot><tr><td>Totale</td></tr></tfoot></table>';
    const output = sanitizeHtml(input);
    expect(output).toContain('src="__IMPORT_IMG__image1.png"');
    expect(output).toContain('alt="Fig"');
    expect(output).not.toContain('onerror');
    expect(output).not.toContain('iframe');
    expect(output).toContain('<td>Totale</td>');
  });
});
