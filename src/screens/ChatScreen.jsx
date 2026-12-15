import { wikipedia } from "../api/wikipedia";
import { officeAnswer } from "../officeAnswer";
import { useState, useEffect, useRef, useMemo } from "react";
import T from "../constants/theme";
import TX from "../constants/translations";
import { askHistoryAI, readQuota } from "../api/claude";
import Spinner from "../components/Spinner";

const MAX_QUESTION = 300;
const HISTORY_TURNS = 4;
const HISTORY_ITEM_CHARS = 400;
const TOPIC_PREVIEW = 6;
const GENERAL_PREVIEW = 8;

const escapeHtml = (str) => str
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;").replace(/'/g, "&#39;");

function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function ChatScreen({ aiConsent, changeConsent, lang, topic = null, onClearTopic, events = [], startItem = null, onStartConsumed }) {
  const isHe = lang === "he";
  const tx = TX[lang];
  const [faq, setFaq] = useState(null);
  const [loading, setLoading] = useState(false);
  const cacheKey = "hm_chat_" + lang + "_" + (topic?.id || "general");
  const [messages, setMessages] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem(cacheKey) || "[]").filter(m=>typeof m?.text === "string"); }
    catch { return []; }
  });
  useEffect(() => {
    if (loading) return;
    try { sessionStorage.setItem(cacheKey, JSON.stringify(messages.slice(-40))); } catch {}
  }, [messages, cacheKey, loading]);
  const [input, setInput] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [asked, setAsked] = useState(() => new Set());
  const threadRef = useRef(null);
  const inputRef = useRef(null);

  // The prepared questions load only when the chat is opened.
  useEffect(() => {
    let active = true;
    import("../constants/faq/index.js").then(m => { if (active) setFaq(m); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const thread = threadRef.current;
    if (thread) thread.scrollTop = thread.scrollHeight;
  }, [messages, faq]);
  useEffect(() => { inputRef.current?.focus({preventScroll:true}); }, [topic]);

  const topicName = (id) => events.find(e => e.id === id)?.name || "";

  const topicList = useMemo(() => (faq && topic ? faq.topicQuestions(topic.id, lang) : []), [faq, topic, lang]);
  const generalList = useMemo(() => (faq && !topic ? shuffle(faq.allQuestions(lang)).slice(0, GENERAL_PREVIEW) : []), [faq, topic, lang]);

  const relatedFor = (item, extraAsked) => {
    if (!faq) return [];
    const seen = new Set([...asked, ...extraAsked]);
    const same = faq.topicQuestions(item.topic, lang).filter(x => !seen.has(x.id));
    const start = Math.max(0, same.findIndex(x => Number(x.id.split("-").pop()) > Number(item.id.split("-").pop())));
    return [...same.slice(start), ...same.slice(0, start)].slice(0, 3);
  };

  const answerPrepared = (item) => {
    if (loading) return;
    const nowAsked = new Set([...asked, item.id]);
    setAsked(nowAsked);
    setMessages(m => [...m,
      { role:"user", text:item.q },
      { role:"ai", text:item.a, prepared:true, related: relatedFor(item, [item.id]) },
    ]);
    setInput("");
  };

  const consumed = useRef(null);
  // A question picked in the pop-up is answered as soon as the chat opens.
  useEffect(() => {
    if (!startItem || startItem === consumed.current) return;
    consumed.current = startItem;
    answerPrepared(startItem);
    onStartConsumed?.();
  }, [startItem]);

  const dialog = useRef(null);
  const [quota,setQuota] = useState(null);
  useEffect(()=>{
    if (loading) return;
    let active = true;
    const refresh = ()=>readQuota().then(data=>{
      if (active && Number.isInteger(data?.limit)) setQuota(data);
    }).catch(()=>{if(active) setQuota(null);});
    refresh();
    const nextDay = Date.parse(new Date().toISOString().slice(0,10)) + 86401000;
    let timer = setTimeout(()=>{ refresh(); timer=setInterval(refresh,86400000); },nextDay-Date.now());
    window.addEventListener("focus",refresh);
    window.addEventListener("online",refresh);
    return ()=>{
      active=false;
      clearTimeout(timer);
      window.removeEventListener("focus",refresh);
      window.removeEventListener("online",refresh);
    };
  },[loading]);
  const send = async (approved=false) => {
    const question = input.trim().slice(0, MAX_QUESTION);
    if (!question || loading) return;

    const local = officeAnswer(question, lang);
    if (local) {
      setMessages(m => [...m, {role:"user", text:question}, {role:"ai", text:local, prepared:true}]);
      setInput("");
      return;
    }

    // A typed question that fully matches a prepared one is answered locally, without the AI.
    if (faq && faq.queryWordCount(question) >= 2) {
      const [best] = faq.searchQuestions(question, lang, topic?.id || null);
      if (best && best.score >= 1) { answerPrepared(best); return; }
    }

    if (!navigator.onLine) {
      window.alert(isHe ? "אין חיבור לרשת. אפשר לבחור שאלה מוכנה." : "Offline. Choose a prepared question.");
      return;
    }
    if (!aiConsent && !approved) {
      dialog.current.showModal();
      return;
    }

    const history = messages
      .filter(m => !m.error && !m.loading)
      .slice(-HISTORY_TURNS)
      .map(m => ({ role: m.role === "user" ? "user" : "assistant", content: m.text.slice(0, HISTORY_ITEM_CHARS) }));
    setMessages(m => [...m, { role:"user", text:question }, { role:"ai", text:"", loading:true }]);
    setInput(""); setLoading(true);
    const sources = await wikipedia(question, lang);
    try {
      const answer = await askHistoryAI({ lang, topic: topic?.name, question, history, sources });
      const related = faq ? faq.searchQuestions(question, lang, topic?.id || null).filter(x => x.score >= 0.34 && !asked.has(x.id)).slice(0, 3) : [];
      setMessages(m => [...m.slice(0, -1), { role:"ai", text:answer, related, sources }]);
    } catch (err) {
      setMessages(m => [...m.slice(0, -1), { role:"ai", text: err?.userMessage || (sources.length ? (isHe ? "הצ׳אט לא זמין כרגע. אפשר לקרוא את תוצאות החיפוש בוויקיפדיה." : "Chat unavailable. Read the Wikipedia search results below.") : tx.error), error:true, sources }]);
    }
    setLoading(false);
  };

  const similar = useMemo(() => {
    if (!faq || input.trim().length < 3) return [];
    return faq.searchQuestions(input, lang, topic?.id || null).filter(x => x.score >= 0.5).slice(0, 3);
  }, [faq, input, lang, topic]);

  const renderText = (text) => escapeHtml(text)
    .replace(/\*\*(.*?)\*\*/g, `<strong style="color:${T.gold}">$1</strong>`)
    .replace(/\n/g, "<br/>");

  const chip = { background:T.surface, border:`1px solid ${T.borderStrong}`, borderRadius:20, padding:"8px 14px", fontSize:".82rem", color:T.gold, cursor:"pointer", fontFamily:"inherit", textAlign: isHe ? "right" : "left" };
  const smallChip = { ...chip, padding:"5px 11px", fontSize:".76rem", background:"transparent" };
  const label = { fontSize:".72rem", color:T.textMuted, fontWeight:700, marginBottom:8 };

  const visibleTopic = showAll ? topicList : topicList.slice(0, TOPIC_PREVIEW);

  return (
    <div style={{ flex:1, display:"flex", flexDirection:"column", minHeight:0, overflow:"hidden" }}>
      {topic && (
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:10, padding:"10px 20px", background:T.accentSoft, borderBottom:`1px solid ${T.border}`, flexWrap:"wrap" }}>
          <div style={{ fontSize:".85rem", color:T.text }}>
            📌 {tx.topicLabel} <strong style={{ color:T.gold }}>{topic.name}</strong>
          </div>
          <button onClick={onClearTopic} style={{ background:"transparent", border:`1px solid ${T.borderStrong}`, borderRadius:16, padding:"4px 12px", fontSize:".76rem", color:T.textDim, cursor:"pointer", fontFamily:"inherit" }}>
            {tx.topicClear} ×
          </button>
        </div>
      )}

      {faq && (
        <div style={{ maxHeight:"24dvh", overflowY:"auto", padding:"10px 20px", borderBottom:`1px solid ${T.border}`, background:T.surface, flexShrink:0 }}>
          <div style={{ maxWidth:640, margin:"0 auto" }}>
            <div style={label}>{topic ? tx.preparedLabel : tx.popularLabel}</div>
            <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
              {(topic ? visibleTopic : generalList).map(item => (
                <button key={item.id} onClick={() => answerPrepared(item)} style={smallChip}>
                  → {item.q}{!topic && <span style={{ color:T.textMuted }}> · {topicName(item.topic)}</span>}
                </button>
              ))}
            </div>
            {topic && topicList.length > TOPIC_PREVIEW && (
              <button onClick={() => setShowAll(v => !v)} style={{ ...smallChip, marginTop:8, color:T.textDim }}>
                {showAll ? tx.showLess : tx.showAll(topicList.length)}
              </button>
            )}
          </div>
        </div>
      )}

      <div ref={threadRef} className="hm-thread" style={{ flex:1, overflowY:"auto", padding:"20px 26px", display:"flex", flexDirection:"column", gap:13 }}>
        {messages.length > 0 && <button className="hm-link" disabled={loading} onClick={()=>{setMessages([]); setAsked(new Set());}}>{isHe?"ניקוי השיחה בלשונית זו":"Clear chat in this tab"}</button>}
        {messages.length === 0 && (
          <div style={{ display:"flex", flexDirection:"column", alignItems:"center", textAlign:"center", padding:"20px 10px", maxWidth:640, margin:"0 auto", width:"100%" }}>
            <div style={{ fontSize:"2.2rem", marginBottom:12 }}>🤖</div>
            <div style={{ fontFamily:"'Comfortaa',sans-serif", fontSize:"1.4rem", fontWeight:900, color:T.gold, marginBottom:8 }}>
              {topic ? `${tx.topicWelcome} ${topic.name}` : tx.chatWelcomeTitle}
            </div>
            <div style={{ fontSize:".95rem", color:T.textDim, lineHeight:1.8, marginBottom:22 }}>{tx.chatWelcomeBody}</div>

            {!faq && <Spinner size={20} />}
          </div>
        )}

        {messages.map((msg, i) => (
          <div key={i} style={{ maxWidth:"min(640px, 100%)", overflowWrap:"anywhere", alignSelf: msg.role==="user" ? (isHe?"flex-start":"flex-end") : (isHe?"flex-end":"flex-start") }}>
            <div style={{
              padding:"12px 16px", fontSize:".9rem", lineHeight:1.75,
              background: msg.role==="user" ? T.gold : T.surface,
              color: msg.role==="user" ? T.onAccent : (msg.error ? T.red : T.text),
              border: msg.role==="ai" ? `1px solid ${T.border}` : "none",
              borderRadius: msg.role==="user"
                ? (isHe ? "15px 15px 15px 4px" : "15px 15px 4px 15px")
                : (isHe ? "15px 15px 4px 15px" : "15px 15px 15px 4px"),
            }}>
              {msg.role === "ai" && !msg.loading && !msg.prepared && !msg.error && <small className="hm-ai">{isHe?"תשובת AI · מומלץ לאמת עובדות":"AI response · Check facts"}</small>}
              {msg.prepared && <div style={{ fontSize:".7rem", color:T.green, fontWeight:700, marginBottom:4 }}>{tx.preparedTag}</div>}
              {msg.loading
                ? <div style={{ display:"flex", gap:8, alignItems:"center" }}><Spinner size={16}/><span style={{ fontSize:".8rem", color:T.gold }}>{tx.thinking}</span></div>
                : <span dangerouslySetInnerHTML={{ __html: renderText(msg.text) }} />}
            </div>
            {msg.sources?.length > 0 && <section style={{marginTop:8,fontSize:".85rem",lineHeight:1.6}}>
              <strong>{isHe?"תוצאות חיפוש בוויקיפדיה":"Wikipedia search results"}</strong>
              {msg.sources.map(source=><details key={source.id} open={msg.error || undefined}>
                <summary style={{cursor:"pointer",color:T.gold}}>{source.title}</summary>
                <p>{source.extract}</p>
                <a style={{color:T.gold}} target="_blank" rel="noreferrer"
                  href={`https://${lang}.wikipedia.org/?curid=${Number(source.id)}`}>
                  {isHe?"לערך ולקרדיט לעורכי ויקיפדיה":"Article and Wikipedia contributors"}
                </a> · <a style={{color:T.gold}} target="_blank" rel="noreferrer" href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>
              </details>)}
            </section>}
            {msg.related?.length > 0 && (
              <div style={{ marginTop:8 }}>
                <div style={{ ...label, marginBottom:6 }}>{tx.relatedLabel}</div>
                <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
                  {msg.related.map(item => <button key={item.id} onClick={() => answerPrepared(item)} style={smallChip}>→ {item.q}</button>)}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      <div style={{ borderTop:`1px solid ${T.border}`, padding:"12px 20px", paddingBottom:"max(12px, calc(12px + env(safe-area-inset-bottom)))", background:T.surface, flexShrink:0 }}>
        <dialog className="hm-consent" ref={dialog} aria-labelledby="ai-consent-title">
          <h2 id="ai-consent-title">{isHe?"לפני השאלה הראשונה":"Before your first question"}</h2>
          <p>{isHe?"נשלח מילות חיפוש לוויקיפדיה. כדי לנסח תשובה, נעביר דרך השרת שלנו ל־Groq את השאלה, עד ארבע הודעות קודמות, תקצירי החיפוש, הנושא, השפה ורמת הקושי.":"We send keywords to Wikipedia. Our server sends your question, up to four previous messages, search excerpts, topic, language and difficulty to Groq to generate an answer."}</p>
          <p>{isHe?"הימנעו משיתוף פרטים אישיים. האישור יישמר בדפדפן זה וניתן לבטל אותו בהגדרות.":"Avoid personal details. Permission is saved in this browser and can be revoked in Settings."}</p>
          <div>
            <button onClick={()=>{dialog.current.close();changeConsent(true);send(true);}}>{isHe?"אישור ושליחה":"Allow and send"}</button>
            <button onClick={()=>dialog.current.close()}>{isHe?"ביטול":"Cancel"}</button>
          </div>
        </dialog>
        {quota && <div className="hm-quota" role="status">
          <strong>{quota.siteFull ? (isHe?"המכסה היומית של האתר מלאה":"Site limit reached today") :
            Number.isInteger(quota.remaining) ?
              (isHe?`שאלות AI שנותרו היום: ${quota.remaining} מתוך ${quota.limit}`:`AI questions left today: ${quota.remaining} of ${quota.limit}`) :
              (isHe?`עד ${quota.limit} שאלות AI ביום`:`Up to ${quota.limit} AI questions daily`)}</strong>
          <span>{isHe?"לכתובת IP · איפוס בחצות UTC · שאלות מוכנות ללא הגבלה":"Per IP · Resets at midnight UTC · Unlimited prepared questions"}</span>
        </div>}
        {similar.length > 0 && (
          <div style={{ maxHeight:"15dvh", overflowY:"auto", maxWidth:640, margin:"0 auto 8px" }}>
            <div style={{ ...label, marginBottom:6 }}>{tx.similarLabel}</div>
            <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
              {similar.map(item => <button key={item.id} onClick={() => answerPrepared(item)} style={smallChip}>⚡ {item.q}</button>)}
            </div>
          </div>
        )}
        <div style={{ display:"flex", gap:8, alignItems:"center", background:T.surface2, border:`1px solid ${T.borderStrong}`, borderRadius:12, padding:"7px 10px", maxWidth:640, margin:"0 auto" }}>
          <button onClick={() => send()} disabled={loading || !input.trim()} aria-label={tx.send}
            style={{ background:T.gold, color:T.onAccent, border:"none", borderRadius:8, width:40, height:40, minWidth:40, cursor: loading || !input.trim() ? "default" : "pointer", opacity: loading || !input.trim() ? .5 : 1, display:"grid", placeItems:"center", flexShrink:0, fontSize:"1rem", order: isHe ? 1 : 0 }}>
            {isHe ? "◄" : "►"}
          </button>
          <textarea
            ref={inputRef}
            value={input} onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key==="Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
            rows={1} maxLength={MAX_QUESTION} placeholder={topic ? tx.topicPlaceholder : tx.chatPlaceholder}
            dir={isHe ? "rtl" : "ltr"}
            style={{ flex:1, background:"transparent", border:"none", outline:"none", color:T.text, fontSize:"16px", resize:"none", maxHeight:100, minHeight:36, textAlign: isHe?"right":"left", fontFamily:"inherit", minWidth:0, lineHeight:1.5, padding:"6px 0" }}
          />
        </div>
        <div style={{ maxWidth:640, margin:"6px auto 0", display:"flex", justifyContent:"space-between", fontSize:".7rem", color:T.textMuted }}>
          <span>{tx.aiNote}</span>
          <span>{input.length}/{MAX_QUESTION}</span>
        </div>
      </div>
    </div>
  );
}
