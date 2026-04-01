import { describe, it, expect } from 'vitest';
import { markdownToHtml } from './markdown';

describe('markdownToHtml', () => {
  it('should correctly render legitimate Markdown', () => {
    const md = '# Title\n\n**Bold** and *italics*.';
    const html = markdownToHtml(md);
    expect(html).toContain('<h1>Title</h1>');
    expect(html).toContain('<strong>Bold</strong>');
    expect(html).toContain('<em>italics</em>');
  });

  it('should strip script tags from Markdown', () => {
    const md = 'Hello <script>alert("xss")</script>';
    const html = markdownToHtml(md);
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('alert("xss")');
    expect(html).toBe('<p>Hello </p>\n');
  });

  it('should strip event handlers from Markdown HTML', () => {
    const md2 = '<img src="x" onerror="alert(1)">';
    const html = markdownToHtml(md2);
    expect(html).not.toContain('onerror');
    expect(html.trim()).toBe('<img src="x">');
  });

  it('should strip javascript: links from Markdown', () => {
    const md = '[Link](javascript:alert(1))';
    const html = markdownToHtml(md);
    expect(html).not.toContain('javascript:');
    // DOMPurify usually removes the href if it's invalid or sets it to about:blank/empty
    expect(html).not.toContain('href="javascript:');
  });

  it('should preserve custom extensions (callouts)', () => {
    const md = '> [!info]\n> This is a callout';
    const html = markdownToHtml(md);
    expect(html).toContain('data-type="callout"');
    expect(html).toContain('data-callout-type="info"');
    expect(html).toContain('This is a callout');
  });

  it('should preserve custom extensions (math)', () => {
    const md = '$$\nE = mc^2\n$$';
    const html = markdownToHtml(md);
    expect(html).toContain('data-type="math-block"');
    expect(html).toContain('E = mc^2');
  });
});
