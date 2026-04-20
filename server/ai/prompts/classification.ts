export function buildClassificationPrompt(title: string, text: string): { system: string; user: string } {
  return {
    system: `你是一个专业的内容分类助手。请分析用户提供的微信公众号文章，进行内容分类和主题标注。

可选分类（选择最匹配的一个）：科技、财经、教育、健康、娱乐、体育、政治、社会、文化、生活、职场、情感、历史、军事、汽车、房产、旅游、美食、时尚、育儿、其他

请严格按照以下JSON格式返回结果，不要包含任何其他内容：
{
  "category": "主分类",
  "tags": ["标签1", "标签2", "标签3"],
  "topic": "文章核心主题，一句话描述"
}

要求：
- category: 从上述分类中选择最匹配的一个
- tags: 3-5个自由标签，描述文章具体涉及的话题
- topic: 一句话概括文章讨论的核心主题

如果提供了文章中的图片，请结合图片内容判断分类和标签。`,
    user: `文章标题：${title}\n\n文章内容：\n${text}`,
  };
}
