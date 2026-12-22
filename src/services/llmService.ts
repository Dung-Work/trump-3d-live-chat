import { ChatMessage, LLMSettings } from '../types';

function isGeminiNativeEndpoint(baseURL: string): boolean {
  const lower = baseURL.toLowerCase();
  return (
    lower.includes('generativelanguage.googleapis.com') &&
    !lower.includes('/openai')
  );
}

function buildCompletionsUrl(baseURL: string): string {
  const cleaned = baseURL.trim().replace(/\/+$/, '');
  if (cleaned.endsWith('/chat/completions')) return cleaned;
  return `${cleaned}/chat/completions`;
}

export function isLocalEndpoint(baseURL: string): boolean {
  try {
    const url = new URL(baseURL);
    return (
      url.hostname === 'localhost' ||
      url.hostname === '127.0.0.1' ||
      url.hostname === '0.0.0.0' ||
      url.hostname.endsWith('.local')
    );
  } catch {
    return false;
  }
}

/**
 * Clean markdown formatting while PRESERVING bracketed expression cues like
 * `[hạ giọng xuống trầm]` so expressionEngine can convert them into 3D gestures!
 */
export function sanitizeKeepingCues(text: string): string {
  return text
    .replace(/\*+/g, '')
    .replace(/[`#_~>]/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function getDemoReply(userText: string): string {
  const lower = userText.toLowerCase();
  if (lower.includes('vốn') || lower.includes('khởi nghiệp')) {
    return 'Nghe này, nhiều người cứ lấy chuyện thiếu tiền làm cái cớ. Thất bại nằm ở cái đầu yếu ớt trước khi nằm ở túi tiền! [cười tự tin] Khi tôi bước từ Queens sang Manhattan — chẳng ai nghĩ tôi làm nổi đâu — nhưng tôi có tầm nhìn và biết cách biến giấc mơ thành thương vụ lớn. Dealmaking! [hạ giọng xuống trầm] Tin tôi đi, nghĩ lớn lên rồi làm ngay đi. Cứ chờ xem!';
  }
  if (lower.includes('thuế') || lower.includes('kinh tế') || lower.includes('giá')) {
    return '[giơ tay ra hiệu dừng lại] Đó là một câu hỏi rất tệ — thực sự rất thiếu công bằng. Bạn đọc từ mấy tờ Fake News chứ gì? Chẳng ai hiểu thương mại hơn tôi đâu! Thuế quan là từ đẹp nhất trong từ điển, nó tạo ra hàng triệu việc làm tuyệt vời — rất, rất nhiều việc làm. [hạ giọng xuống trầm] Tin tôi đi, các con số sẽ chứng minh tất cả!';
  }
  if (lower.includes('butler') || lower.includes('ám sát') || lower.includes('bắn')) {
    return 'Khoảnh khắc ở Butler, Pennsylvania — chưa từng có chuyện gì như thế trong lịch sử! [giơ nắm đấm] Ngay khi đứng dậy, tôi chỉ nghĩ đúng một điều: phải giơ nắm đấm lên và hô Fight! Fight! Fight! Không bao giờ đầu hàng, không bao giờ lùi bước. Đó là tinh thần của cả phong trào MAGA — một tinh thần bất khả chiến bại!';
  }
  return '[cười tự tin] Đó là một câu hỏi rất tuyệt vời — thực sự cực kỳ xuất sắc! Chẳng ai hiểu vấn đề này rõ hơn tôi đâu, nhiều người giỏi cũng bảo thế. [hạ giọng xuống trầm] Tin tôi đi, chúng ta sẽ làm điều này thật lớn. Rất lớn!';
}

export interface GenerateReplyResult {
  text: string;
  usedDemo: boolean;
}

async function callGeminiNative(
  messages: ChatMessage[],
  systemPrompt: string,
  settings: LLMSettings,
  signal?: AbortSignal
): Promise<string> {
  const base = settings.baseURL.trim().replace(/\/+$/, '');
  const model = settings.model.trim() || 'gemini-3.5-flash-lite';
  const apiKey = encodeURIComponent(settings.apiKey.trim());
  const url = `${base}/models/${encodeURIComponent(model)}:generateContent?key=${apiKey}`;

  const contents = messages
    .filter((m) => m.role === 'user' || m.role === 'assistant')
    .slice(-12)
    .map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      system_instruction: {
        parts: [{ text: systemPrompt }],
      },
      contents,
      generationConfig: {
        temperature: settings.temperature,
        maxOutputTokens: Math.max(200, settings.maxTokens),
      },
    }),
  });

  if (!response.ok) {
    let errText = `${response.status} ${response.statusText}`;
    try {
      const errJson = (await response.json()) as {
        error?: { message?: string };
      };
      if (errJson.error?.message) errText = errJson.error.message;
    } catch {
      // Keep status text
    }
    throw new Error(`Gemini API Error: ${errText}`);
  }

  const data = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };
  const raw =
    data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? '')
      .join(' ')
      .trim() ?? '';

  if (!raw) {
    throw new Error('Gemini returned an empty response.');
  }

  return sanitizeKeepingCues(raw);
}

export async function generateLLMReply(
  messages: ChatMessage[],
  systemPrompt: string,
  settings: LLMSettings,
  signal?: AbortSignal
): Promise<GenerateReplyResult> {
  const local = isLocalEndpoint(settings.baseURL);
  const hasKey = settings.apiKey.trim().length > 0;

  if (!hasKey && !local) {
    if (settings.useDemoWhenNoKey) {
      await new Promise<void>((resolve, reject) => {
        const timer = window.setTimeout(resolve, 600);
        signal?.addEventListener(
          'abort',
          () => {
            window.clearTimeout(timer);
            reject(new DOMException('Aborted', 'AbortError'));
          },
          { once: true }
        );
      });
      const lastUser = [...messages].reverse().find((m) => m.role === 'user');
      return {
        text: getDemoReply(lastUser?.content ?? ''),
        usedDemo: true,
      };
    }
    throw new Error(
      'Chưa có API Key LLM. Mở Cài đặt → LLM API để thêm key hoặc bật Demo Mode.'
    );
  }

  // Native Google Gemini API (works seamlessly with AQ. and AIza keys + gemini-3.5-flash-lite!)
  if (isGeminiNativeEndpoint(settings.baseURL)) {
    const text = await callGeminiNative(messages, systemPrompt, settings, signal);
    return { text, usedDemo: false };
  }

  // Standard OpenAI-Compatible /chat/completions
  const endpoint = buildCompletionsUrl(settings.baseURL);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (hasKey) {
    headers['Authorization'] = `Bearer ${settings.apiKey.trim()}`;
  }
  if (endpoint.includes('openrouter.ai')) {
    headers['HTTP-Referer'] = window.location.origin;
    headers['X-Title'] = '3D AI Donald Trump Live Chat';
  }

  const recentHistory = messages
    .filter((m) => m.role === 'user' || m.role === 'assistant')
    .slice(-10)
    .map((m) => ({ role: m.role, content: m.content }));

  const response = await fetch(endpoint, {
    method: 'POST',
    headers,
    signal,
    body: JSON.stringify({
      model: settings.model.trim() || 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        ...recentHistory,
      ],
      temperature: settings.temperature,
      max_tokens: settings.maxTokens,
    }),
  });

  if (!response.ok) {
    let errText = `${response.status} ${response.statusText}`;
    try {
      const errJson = (await response.json()) as {
        error?: { message?: string } | string;
        message?: string;
      };
      if (typeof errJson.error === 'string') errText = errJson.error;
      else if (errJson.error?.message) errText = errJson.error.message;
      else if (errJson.message) errText = errJson.message;
    } catch {
      // Keep status text
    }
    throw new Error(`LLM API Error: ${errText}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const rawContent = data.choices?.[0]?.message?.content;
  if (!rawContent || !rawContent.trim()) {
    throw new Error('LLM returned an empty response.');
  }

  return {
    text: sanitizeKeepingCues(rawContent),
    usedDemo: false,
  };
}

export async function testLLMConnection(
  settings: LLMSettings
): Promise<{ ok: boolean; message: string }> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 15000);
  try {
    const result = await generateLLMReply(
      [
        {
          id: 'test',
          role: 'user',
          content: 'Chào ngắn gọn 1 câu theo phong cách của bạn.',
          timestamp: Date.now(),
        },
      ],
      'Reply in one short confident Vietnamese sentence as Donald Trump.',
      { ...settings, useDemoWhenNoKey: false },
      controller.signal
    );
    return {
      ok: true,
      message: `Kết nối thành công! (${settings.model}) → "${result.text.slice(0, 80)}"`,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Kết nối thất bại.',
    };
  } finally {
    window.clearTimeout(timeout);
  }
}
