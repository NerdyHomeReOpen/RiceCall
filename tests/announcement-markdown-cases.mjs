// Copied from RiceCallBlueprint/shared/announcement-markdown-cases.mjs by scripts/sync-shared.mjs. Do not edit; change the source and run the script.
// Cases every product runs against its copy of announcement-markdown.ts, so a different marked version or a local edit shows up as a failure.

export const HTML_CASES = [
  { name: 'GFM tables render', markdown: '| a | b |\n| - | - |\n| 1 | 2 |', includes: ['<table>', '<th>a</th>', '<td>2</td>'] },
  { name: 'tables are wrapped in a block that can scroll', markdown: '| a | b |\n| - | - |\n| 1 | 2 |', includes: ['<div class="announcement-table"><table>', '</table>\n</div>'] },
  { name: 'GFM strikethrough renders', markdown: '~~old~~', includes: ['<del>old</del>'] },
  {
    name: 'bare URLs become external links',
    markdown: 'see https://ricecall.com/vip',
    includes: ['<a href="https://ricecall.com/vip" target="_blank" rel="noopener noreferrer">https://ricecall.com/vip</a>'],
  },
  {
    name: 'a bare URL ends before full-width punctuation',
    markdown: '（https://ricecall.com/vip）請看 https://ricecall.com/faq。謝謝，https://ricecall.com/台灣/頁！',
    includes: ['href="https://ricecall.com/vip"', '</a>）請看', 'href="https://ricecall.com/faq"', '</a>。謝謝，', '>https://ricecall.com/台灣/頁</a>！'],
  },
  { name: 'a single line break becomes <br>', markdown: 'line one\nline two', includes: ['line one<br>line two'] },
  { name: 'raw HTML is shown as text', markdown: 'a <span style="color:red">red</span> word', includes: ['&lt;span style=&quot;color:red&quot;&gt;red&lt;/span&gt;'], excludes: ['<span'] },
  { name: 'raw HTML blocks are shown as text', markdown: '<script>alert(1)</script>', includes: ['&lt;script&gt;alert(1)&lt;/script&gt;'], excludes: ['<script'] },
  { name: 'site paths link without a new tab', markdown: '[rules](/rules)', includes: ['<a href="/rules">rules</a>'], excludes: ['target='] },
  { name: 'non-web link URLs keep only the text', markdown: '[bad](javascript:alert(1)) [mail](mailto:a@b.c)', includes: ['bad', 'mail'], excludes: ['<a', 'javascript:', 'mailto:'] },
  { name: 'web images render lazily', markdown: '![cat](https://ricecall.com/cat.png)', includes: ['<img src="https://ricecall.com/cat.png" alt="cat" loading="lazy">'] },
  { name: 'non-web images keep only the alt text', markdown: '![bad](javascript:alert(1))', includes: ['bad'], excludes: ['<img', 'javascript:'] },
  { name: 'a leading banner image is removed', markdown: '![banner](https://ricecall.com/banner.png)\n\nHello', includes: ['<p>Hello</p>'], excludes: ['banner.png'] },
  { name: 'a banner image after the first line stays', markdown: 'Hello\n\n![banner](https://ricecall.com/banner.png)', includes: ['banner.png'] },
  { name: 'timestamps become <time> elements', markdown: 'starts <t:1766516400:F> sharp', includes: ['<time datetime="2025-12-23T19:00:00.000Z">'], excludes: ['&lt;t:'] },
  { name: 'timestamps without a style still render', markdown: '<t:1766516400>', includes: ['<time datetime="2025-12-23T19:00:00.000Z">'] },
  { name: 'unknown timestamp styles stay as text', markdown: '<t:1766516400:X>', includes: ['&lt;t:1766516400:X&gt;'], excludes: ['<time'] },
  { name: 'timestamps outside the date range stay as text', markdown: '<t:99999999999999999:F>', includes: ['&lt;t:99999999999999999:F&gt;'], excludes: ['<time'] },
  { name: 'paths that leave the site keep only the text', markdown: '[x](/\\evil.com)', includes: ['x'], excludes: ['<a', 'evil.com'] },
];

export const PLAIN_TEXT_CASES = [
  { name: 'formatting is dropped', markdown: '# Title\n\n**bold** and [link](https://ricecall.com)', text: 'Title bold and link' },
  { name: 'images and the banner are dropped', markdown: '![banner](https://ricecall.com/b.png)\n\n![cat](https://ricecall.com/c.png) after', text: 'after' },
  { name: 'inline formatting adds no spaces', markdown: '**甲**、**乙** and `code`.', text: '甲、乙 and code.' },
  { name: 'list items and table cells keep their words', markdown: '- one\n- two\n\n| a | b |\n| - | - |\n| 1 | 2 |', text: 'one two a b 1 2' },
];
