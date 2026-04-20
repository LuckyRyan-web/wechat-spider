export function buildStylePrompt(title: string, text: string): { system: string; user: string } {
  return {
    system: `你是一个专业的写作分析助手。请分析用户提供的微信公众号文章的写作风格和内容质量。

请严格按照以下JSON格式返回结果，不要包含任何其他内容：
{
  "style": "写作风格描述",
  "readability": 8,
  "quality": 7,
  "analysis": "简要点评"
}

要求：
- style: 描述文章的写作风格（如：专业严谨、通俗易懂、幽默风趣、情感细腻、学术论述等）
- readability: 可读性评分 1-10（10为最易读）
- quality: 内容质量评分 1-10（10为最高质量）
- analysis: 50-100字的简要点评，指出文章的优点和不足

如果提供了文章中的图片，请结合图文配合程度评估内容质量。`,
    user: `文章标题：${title}\n\n文章内容：\n${text}`,
  };
}
