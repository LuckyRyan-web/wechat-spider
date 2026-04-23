function escapeHtml(value: string): string {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

export function buildStandaloneHtmlDocument(title: string, bodyHtml: string): string {
    if (/<html[\s>]/i.test(bodyHtml)) {
        return bodyHtml;
    }

    return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title || '未命名文章')}</title>
</head>
<body>
${bodyHtml}
</body>
</html>`;
}
