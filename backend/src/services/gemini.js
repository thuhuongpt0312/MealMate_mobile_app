// Gọi Gemini API (REST generateContent). Khóa chỉ dùng phía server, không bao giờ gửi xuống trình duyệt.
import { config } from '../config.js';
import { HttpError } from '../utils/http.js';

const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';
const TIMEOUT_MS = 40_000; // mỗi lần thử
const RETRIES = 1; // lỗi mạng / quá giờ / lỗi 5xx của Google thì thử lại 1 lần
let thinkingSupported = true; // model không hỗ trợ thinkingLevel (ví dụ đời 2.5) → tự bỏ, không lỗi

/**
 * Gửi 1 lượt cho Gemini. `contents` là lịch sử hội thoại theo đúng định dạng Gemini
 * (giữ nguyên phần model trả về, kể cả thoughtSignature, để model gọi hàm nhiều bước ổn định).
 * - Có `tools`: model được gọi hàm (vòng lặp trợ lý).
 * - Có `schema`: model BẮT BUỘC trả JSON đúng khuôn (đọc hóa đơn, phân loại nguyên liệu…), không gọi hàm.
 * `task` chỉ để ghi log / để model giả trong test biết đang làm việc gì.
 * @returns {Promise<{ content, finishReason, usage }>}
 */
async function realClient(request, attempt = 0) {
  if (!config.geminiApiKey) throw new HttpError(503, 'Tính năng AI chưa được cấu hình (thiếu GEMINI_API_KEY)');
  const { system, contents, tools, schema } = request;
  const retry = (reason) => {
    console.warn(`Gemini: ${reason}, thử lại (${attempt + 1}/${RETRIES})`);
    return realClient(request, attempt + 1);
  };
  // Tự hủy bằng AbortController (bao cả lúc kết nối lẫn lúc đọc phản hồi)
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new DOMException('timeout', 'TimeoutError')), TIMEOUT_MS);
  const thinking = thinkingSupported && config.geminiThinkingLevel ? { thinkingConfig: { thinkingLevel: config.geminiThinkingLevel } } : null;
  let res;
  try {
    res = await fetch(`${BASE_URL}/models/${encodeURIComponent(config.geminiModel)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': config.geminiApiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents,
        ...(tools?.length && { tools: [{ functionDeclarations: tools }], toolConfig: { functionCallingConfig: { mode: 'AUTO' } } }),
        ...((thinking || schema) && {
          generationConfig: {
            ...thinking,
            ...(schema && { responseMimeType: 'application/json', responseSchema: schema, temperature: 0.1 }),
          },
        }),
      }),
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    const timeout = controller.signal.aborted;
    if (attempt < RETRIES) return retry(timeout ? 'quá giờ' : `lỗi mạng ${err.cause?.code ?? err.name}`);
    throw new HttpError(502, timeout ? 'Trợ lý AI phản hồi quá lâu, thử lại sau' : 'Không kết nối được Gemini');
  }
  let data;
  try {
    data = await res.json();
  } catch {
    data = null;
  } finally {
    clearTimeout(timer);
  }
  if (data === null) {
    if (attempt < RETRIES) return retry(controller.signal.aborted ? 'quá giờ khi đọc phản hồi' : 'phản hồi hỏng');
    throw new HttpError(502, 'Trợ lý AI phản hồi quá lâu, thử lại sau');
  }
  if (!res.ok && res.status === 400 && thinking && /thinking/i.test(data.error?.message ?? '')) {
    thinkingSupported = false;
    return realClient(request);
  }
  if (!res.ok) {
    // Không trả nguyên thông báo của Google về client (có thể lộ cấu hình); ghi log phía server
    console.error('Gemini lỗi', res.status, data.error?.status, data.error?.message);
    if (res.status === 429) throw new HttpError(429, 'Trợ lý AI đang quá tải hoặc hết hạn mức, thử lại sau ít phút');
    if (res.status >= 500 && attempt < RETRIES) return retry(`lỗi ${res.status}`);
    throw new HttpError(502, 'Trợ lý AI đang gặp sự cố, thử lại sau');
  }
  const candidate = data.candidates?.[0];
  return {
    content: candidate?.content ?? { role: 'model', parts: [] },
    finishReason: candidate?.finishReason ?? data.promptFeedback?.blockReason ?? 'UNKNOWN',
    usage: data.usageMetadata ?? null,
  };
}

let client = realClient;

export const callModel = (request) => client(request);

/** Cho test thay Gemini thật bằng model giả (không gọi mạng, không tốn hạn mức). */
export function setModelClient(fn) {
  client = fn ?? realClient;
}

export const assistantAvailable = () => Boolean(config.geminiApiKey) || client !== realClient;
export const aiAvailable = assistantAvailable;

/**
 * Giao 1 việc có khuôn kết quả cố định cho model (không hội thoại, không gọi hàm).
 * `parts`: nội dung gửi kèm – chữ và/hoặc ảnh ({ inlineData: { mimeType, data } }).
 * Trả về đối tượng JSON đã parse; model trả sai định dạng → 502.
 */
export async function generateJson({ task, system, parts, schema }) {
  const { content, finishReason } = await callModel({ task, system, schema, contents: [{ role: 'user', parts }] });
  const text = (content?.parts ?? []).filter((p) => p.text && !p.thought).map((p) => p.text).join('');
  try {
    return JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ''));
  } catch {
    console.error(`Gemini (${task}) trả về không phải JSON, finishReason=${finishReason}`);
    throw new HttpError(502, 'AI trả kết quả không đọc được, thử lại sau');
  }
}
