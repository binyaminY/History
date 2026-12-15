import { Capacitor, CapacitorHttp } from "@capacitor/core";
async function postChat(payload) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);
  try {
    if (Capacitor.isNativePlatform()) {
      const base = import.meta.env.VITE_API_ORIGIN;
      if (!base?.startsWith("https://")) throw Object.assign(new Error(), {
        userMessage:payload.lang==="he"?"הצ׳אט אינו מחובר לשרת. אפשר לבחור שאלה מוכנה.":"Chat server unavailable. Choose a prepared question."
      });
      const {status,data} = await CapacitorHttp.post({
        url:new URL("/api/chat",base).href, headers:{"Content-Type":"application/json"},
        data:payload,connectTimeout:5000,readTimeout:25000
      });
      if (payload.kind==="quota" && status===200) return data;
      if(status!==200 || !data?.text) throw Object.assign(new Error(),{userMessage:data?.error});
      return data.text;
    }
    const response = await fetch("/api/chat", {
      method:"POST", signal:controller.signal,
      headers:{"Content-Type":"application/json"}, body:JSON.stringify(payload)
    });
    const data = await response.json();
    if (payload.kind==="quota" && response.ok) return data;
    if (!response.ok || !data.text) throw Object.assign(new Error("Chat failed"), {userMessage:data.error});
    return data.text;
  } catch (error) {
    if (controller.signal.aborted) error.userMessage = payload.lang === "he" ? "הבקשה ארכה זמן רב מדי. נסו שוב." : "Request timed out. Please try again.";
    throw error;
  } finally { clearTimeout(timeout); }
}

// Short history Q&A. The server owns the instructions; we only send the question.
export function askHistoryAI({ lang, topic, question, history = [], sources = [] }) {
  let difficulty = 1;
  try { difficulty = JSON.parse(localStorage.getItem("hm_progress"))?.difficulty ?? 1; } catch {}
  return postChat({ difficulty,kind: "chat", lang, topic: topic || "", question, history, sources });
}

export const readQuota = () => postChat({kind:"quota"});
