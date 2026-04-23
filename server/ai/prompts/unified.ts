/**
 * Unified AI analysis prompt: summary + classification + style in a single call.
 * Categories are dynamically injected from settings.
 */
export function buildUnifiedPrompt(
    title: string,
    text: string,
    categories: string[]
): { system: string; user: string } {
    const categoryList = categories.join('、');

    return {
        system: `你是一个专业的内容分析助手。请分析用户提供的微信公众号文章，完成以下三项分析任务，并将结果合并为一个 JSON 返回。

请严格按照以下 JSON 格式返回结果，不要包含任何其他内容：
{
  "summary": "文章摘要",
  "keywords": ["关键词1", "关键词2", "关键词3", "关键词4", "关键词5"],
  "category": "主分类",
  "tags": ["标签1", "标签2", "标签3"],
  "topic": "文章核心主题，一句话描述",
  "style": "写作风格描述",
  "readability": 8,
  "quality": 7
}

各字段要求：

**摘要部分：**
- summary: 准确概括文章核心内容
- keywords: 提取5个最能代表文章主题的关键词

**分类部分：**
- category: 从以下分类中选择最匹配的一个：${categoryList}
- tags: 3-5个自由标签，描述文章具体涉及的话题
- topic: 一句话概括文章讨论的核心主题

**风格部分：**
- style: 描述文章的写作风格（如：专业严谨、通俗易懂、幽默风趣、情感细腻、学术论述等）
- readability: 可读性评分 1-10（10为最易读）
- quality: 内容质量评分 1-10（10为最高质量）`,
        user: `文章标题：${title}\n\n文章内容：\n${text}`,
    };
}
