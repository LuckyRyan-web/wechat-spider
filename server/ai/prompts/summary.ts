export function buildSummaryPrompt(title: string, text: string): { system: string; user: string } {
  return {
    system: `你是一个专业的内容分析助手。请分析用户提供的微信公众号文章，生成摘要和关键词。

请严格按照以下JSON格式返回结果，不要包含任何其他内容：
{
  "summary": "文章摘要，不超过200字",
  "keywords": ["关键词1", "关键词2", "关键词3", "关键词4", "关键词5"]
}

要求：
- summary: 准确概括文章核心内容，不超过200字
- keywords: 提取5个最能代表文章主题的关键词

如果提供了文章中的图片，请结合图片内容进行分析。`,
    user: `文章标题：${title}\n\n文章内容：\n${text}`,
  };
}
