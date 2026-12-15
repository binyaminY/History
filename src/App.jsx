import "./app.css";
import Learning from "./components/Learning";
import { readProgress, record, dayNumber } from "./progress";
import { useState, useEffect } from "react";
import T from "./constants/theme";
import TX from "./constants/translations";
import EVENTS from "./constants/events";
import EventModal from "./components/EventModal";
import HomeScreen from "./screens/HomeScreen";
import TimelineScreen from "./screens/TimelineScreen";
import ChatScreen from "./screens/ChatScreen";
import QuizScreen from "./screens/QuizScreen";
import BackgroundArt from "./components/BackgroundArt";
import AskPopup from "./components/AskPopup";
import SettingsPanel, { TEXT_SIZES, DEFAULT_PREFS } from "./components/SettingsPanel";
import logoMark from "./images/logo-mark.png";

const SCREENS = ["home", "timeline", "chat", "quiz"];

// "#/timeline" opens a screen and "#/topic/egypt" opens a topic, so every view has its own link.
function parseHash() {
  const h = typeof window === "undefined" ? "" : window.location.hash.replace(/^#\/?/, "");
  const [a, b] = h.split("/");
  // Old bookmarks now open the saved panel on the home page.
  if (a === "saved") return { screen:"home", modal:null, saved:true };
  if (a === "topic" && b) return { screen: "home", modal: b };
  if (SCREENS.includes(a)) return { screen: a, modal: null };
  return { screen: "home", modal: null };
}


function currentRoute() {
  const route = parseHash();
  if (!route.modal) return route;
  const origin = history.state?.originScreen;
  return {...route, screen:SCREENS.includes(origin) ? origin : "home",
    saved:origin==="saved" || history.state?.savedOpen};
}

export default function App() {
  const [lang, setLang] = useState(() => {
    try { return localStorage.getItem("hm_lang") === "en" ? "en" : "he"; } catch { return "he"; }
  });
  const level = "beginner";
  const [screen, setScreen] = useState(() => currentRoute().screen);
  const [savedOpen, setSavedOpen] = useState(() => !!currentRoute().saved);
  function toggleSavedPanel(show) {
    history.replaceState(history.state, "", show ? "#/saved" : "#/home");
    setSavedOpen(show);
  }
  const [saved, setSaved] = useState(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem("hm_react_saved") || "[]");
      return Array.isArray(parsed) ? parsed.filter(x => x && typeof x.id === "string") : [];
    } catch { return []; }
  });
  const [toast, setToast] = useState("");
  const [modal, setModal] = useState(() => parseHash().modal);
  const [progress, update] = useState(readProgress);
  const [day, setDay] = useState(dayNumber);
  useEffect(() => {
    const timer = setInterval(() => setDay(dayNumber()), 30000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    try { localStorage.setItem("hm_progress", JSON.stringify(progress)); } catch {}
  }, [progress]);
  useEffect(() => {
    if (EVENTS.en.some(e => e.id === modal)) update(p => record(p, modal, dayNumber()));
  }, [modal]);
  const [chatTopic, setChatTopic] = useState(() => history.state?.chatTopic || null);
  const [lastTopic, rememberTopic] = useState(() => {
    try { return eventsForChat(sessionStorage.getItem("hm_last_topic")); } catch { return null; }
  });
  function eventsForChat(id) {
    const event=EVENTS.en.find(x=>x.id===id);
    return event ? {id,name:event.name} : null;
  }
  useEffect(()=>{
    if(screen !== "chat") return;
    rememberTopic(chatTopic);
    try { sessionStorage.setItem("hm_last_topic",chatTopic?.id || ""); } catch {}
  },[screen,chatTopic]);
  const [startDaily,setStartDaily] = useState(false);
  const [startItem, setStartItem] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [prefs, setPrefs] = useState(() => {
    const base = { ...DEFAULT_PREFS };
    try {
      base.motion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      base.contrast = window.matchMedia("(prefers-contrast: more)").matches;
      const oldRaw = localStorage.getItem("hm_text_size");
      const old = oldRaw === null ? NaN : Number(oldRaw);
      if (Number.isInteger(old) && old >= 0 && old < TEXT_SIZES.length) base.size = old;
      const saved = JSON.parse(localStorage.getItem("hm_prefs") || "null");
      if (saved && typeof saved === "object") {
        for (const k of Object.keys(DEFAULT_PREFS)) if (typeof saved[k] === typeof DEFAULT_PREFS[k]) base[k] = saved[k];
        if (!(base.size >= 0 && base.size < TEXT_SIZES.length)) base.size = DEFAULT_PREFS.size;
      }
    } catch {}
    return base;
  });
  const [aiConsent,setConsent] = useState(()=>{
    try { return localStorage.getItem("hm_ai_consent_v1")==="yes"; } catch { return false; }
  });
  function changeConsent(value) {
    setConsent(value);
    try { localStorage.setItem("hm_ai_consent_v1",value?"yes":"no"); } catch {}
  }
  useEffect(()=>{
    const sync = e=>{
      if(e.key==="hm_ai_consent_v1" || e.key===null) setConsent(e.newValue==="yes");
    };
    window.addEventListener("storage",sync);
    return ()=>window.removeEventListener("storage",sync);
  },[]);
  const setPref = (k, v) => setPrefs(p => ({ ...p, [k]: v }));

  const isHe = lang === "he";
  const tx = TX[lang];
  const events = EVENTS[lang];

  useEffect(() => {
    if (toast) { const t = setTimeout(() => setToast(""), 2400); return () => clearTimeout(t); }
  }, [toast]);

  useEffect(() => {
    try { localStorage.setItem("hm_react_saved", JSON.stringify(saved)); } catch {}
  }, [saved]);

  useEffect(() => {
    try { localStorage.setItem("hm_lang", lang); } catch {}
  }, [lang]);

  useEffect(() => {
    const sync = () => {
      setStartDaily(false);
      const route = currentRoute();
      setModal(route.modal);
      setScreen(route.screen);
      setSavedOpen(!!route.saved);
      setChatTopic(history.state?.chatTopic || null);
    };
    window.addEventListener("popstate", sync);
    window.addEventListener("hashchange", sync);
    return () => {
      window.removeEventListener("popstate", sync);
      window.removeEventListener("hashchange", sync);
    };
  }, []);

  // Keep the underlying list position when a topic opens or closes.
  useEffect(() => {
    window.scrollTo({top:0, behavior:"instant"});
  }, [screen]);

  const go = (id, topic = null) => {
    setStartDaily(false);
    setSavedOpen(false);
    if (id !== screen || savedOpen || modal || topic?.id !== chatTopic?.id) {
      history.pushState({chatTopic:topic}, "", "#/" + id);
    }
    setChatTopic(topic);
    setModal(null);
    setScreen(id);
  };
  const openModal = id => {
    history.pushState({originScreen:screen,chatTopic,savedOpen}, "", "#/topic/" + id);
    setModal(id);
  };
  const closeModal = () => {
    if (history.state?.originScreen) history.back();
    else {
      setModal(null);
      history.replaceState(null, "", "#/" + screen);
    }
  };

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = isHe ? "rtl" : "ltr";
  }, [lang, isHe]);

  // Light / dark: a saved choice wins, otherwise follow the system until the user picks one.
  const [theme, setThemeState] = useState(() => document.documentElement.dataset.theme === "dark" ? "dark" : "light");
  const applyTheme = (t) => {
    document.documentElement.dataset.theme = t;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", t === "dark" ? "#0b1220" : "#2563eb");
    setThemeState(t);
  };
  const [themePref, setThemePrefState] = useState(() => {
    try { const v = localStorage.getItem("hm_theme"); return v === "dark" || v === "light" ? v : "system"; } catch { return "system"; }
  });
  const setThemePref = (v) => {
    setThemePrefState(v);
    try { v === "system" ? localStorage.removeItem("hm_theme") : localStorage.setItem("hm_theme", v); } catch {}
    applyTheme(v === "system" ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : v);
  };
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (ev) => {
      let stored = null;
      try { stored = localStorage.getItem("hm_theme"); } catch {}
      if (!stored) applyTheme(ev.matches ? "dark" : "light");
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Display preferences become data attributes on <html>; the CSS below reacts to them.
  useEffect(() => {
    const d = document.documentElement;
    d.style.fontSize = TEXT_SIZES[prefs.size] + "%";
    d.dataset.contrast = prefs.contrast ? "high" : "normal";
    d.dataset.motion = prefs.motion ? "reduce" : "normal";
    d.dataset.art = prefs.art ? "on" : "off";
    d.dataset.links = prefs.links ? "underline" : "normal";
    d.dataset.font = prefs.font ? "readable" : "normal";
    d.dataset.spacing = prefs.spacing ? "wide" : "normal";
    d.dataset.focus = prefs.focus ? "strong" : "normal";
    try { localStorage.setItem("hm_prefs", JSON.stringify(prefs)); } catch {}
  }, [prefs]);

  const resetPrefs = () => {
    changeConsent(false);
    setPrefs({ ...DEFAULT_PREFS });
    setThemePref("system");
  };

  const saveEvent = (id) => {
    const e = events.find(x => x.id === id);
    if (!e) return;
    if (saved.find(s => s.id === "ev-"+id)) { setToast(tx.alreadySaved); return; }
    setSaved(s => [...s, { type:tx.typeEvent, name:e.name, id:"ev-"+id }]);
    setToast(tx.saveSuccess);
  };

  const removeItem = (idx) => setSaved(s => s.filter((_,i) => i !== idx));

  const openEventAndGoChat = (id) => {
    const e = events.find(x => x.id === id);
    if (!e) return;
    go("chat", {id:e.id, name:e.name});
  };

  const navTabs = [
    { id:"home", label:tx.navExplore },
    { id:"timeline", label:tx.navTimeline },
    { id:"chat", label:tx.navChat },
    { id:"quiz", label:tx.navQuiz },
  ];

  const [offline,setOffline] = useState(false);
  useEffect(()=>{
    const refresh = ()=>setOffline(!navigator.onLine);
    refresh();
    window.addEventListener("online",refresh);
    window.addEventListener("offline",refresh);
    return ()=>{
      window.removeEventListener("online",refresh);
      window.removeEventListener("offline",refresh);
    };
  },[]);
  const modalEvent = modal ? events.find(e => e.id === modal) : null;

  return (
    <div className={screen==="chat" ? "hm-chat-page" : undefined} style={{
      background:T.bg, color:T.text,
      fontFamily: isHe ? "'Comfortaa','Nunito',sans-serif" : "'Nunito','Comfortaa',sans-serif",
      minHeight:"100vh", display:"flex", flexDirection:"column",
      direction: isHe ? "rtl" : "ltr", position:"relative",
    }}>
      <a href="#main" className="hm-skip" onClick={ev => { ev.preventDefault(); document.getElementById("main")?.focus(); }}>{isHe ? "דלג לתוכן הראשי" : "Skip to main content"}</a>
      <BackgroundArt />
      {offline && <div role="status" style={{padding:"12px",textAlign:"center",background:T.accentSoft}}>
        {isHe ? "ללא רשת · הנושאים, החידונים והשאלות המוכנות זמינים. מפות וצ׳אט AI דורשים חיבור." :
          "Offline · Topics, quizzes and prepared questions are available. Maps and AI chat require a connection."}
      </div>}


      <nav className="hm-nav" aria-label={tx.navAria} style={{
        display:"flex", alignItems:"center", justifyContent:"space-between",
        padding:"13px 24px", paddingTop:"max(13px, calc(13px + env(safe-area-inset-top)))",
        paddingInlineStart:"max(24px, calc(24px + env(safe-area-inset-left)))",
        paddingInlineEnd:"max(24px, calc(24px + env(safe-area-inset-right)))",
        borderBottom:`1px solid ${T.border}`,
        background:T.navBg,
        position:"sticky", top:0, zIndex:100, flexWrap:"wrap", gap:8,
      }}>
        <button onClick={() => { setModal(null); go("home"); setChatTopic(null); }}
          aria-label={isHe ? "חזרה לדף הבית" : "Back to home"}
          style={{ display:"flex", alignItems:"center", gap:10, background:"none", border:"none", padding:0, cursor:"pointer", fontFamily:"inherit" }}>
          <img src={logoMark} alt="" aria-hidden="true" style={{ height:40, width:"auto", display:"block" }} />
          <span style={{ fontFamily:"Georgia,'Times New Roman',serif", fontSize:"1.3rem", fontWeight:600, color:T.logo, letterSpacing:"-.01em" }}>history with ben</span>
        </button>
        <div className="hm-tabs" style={{ display:"flex", gap:3, background:T.surface2, border:`1px solid ${T.border}`, borderRadius:11, padding:3, flexWrap:"wrap", justifyContent:"center" }}>
          {navTabs.map(tab => (
            <button key={tab.id} aria-current={screen===tab.id ? "page" : undefined} onClick={() => go(tab.id,tab.id==="chat" ? lastTopic : null)} style={{
              padding:"6px 13px", borderRadius:8, border:"none",
              background: screen===tab.id ? T.gold : "transparent",
              color: screen===tab.id ? T.onAccent : T.textDim,
              cursor:"pointer", fontSize:".8rem", fontWeight: screen===tab.id ? 700 : 500,
              transition:"all .2s", whiteSpace:"nowrap", fontFamily:"inherit",
            }}>{tab.label}</button>
          ))}
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:8 }}>
          <button onClick={() => setSettingsOpen(true)} aria-haspopup="dialog" aria-expanded={settingsOpen}
            aria-label={isHe ? "הגדרות נגישות והצגה" : "Accessibility and display settings"} style={{
            background:T.surface2, border:`1px solid ${T.borderStrong}`, borderRadius:20,
            padding:"5px 13px", fontSize:".79rem", fontWeight:700, color:T.gold, cursor:"pointer", fontFamily:"inherit",
            display:"inline-flex", alignItems:"center", gap:6, whiteSpace:"nowrap",
          }}><span aria-hidden="true">⚙️</span>{isHe ? "הגדרות" : "Settings"}</button>
          <button onClick={() => setLang(l => l==="he"?"en":"he")} lang={isHe ? "en" : "he"} style={{
            background:T.surface2, border:`1px solid ${T.borderStrong}`, borderRadius:20,
            padding:"5px 13px", fontSize:".79rem", color:T.gold, cursor:"pointer", fontFamily:"inherit",
          }}>{tx.langToggle}</button>
        </div>
      </nav>

      <main id="main" tabIndex={-1} style={{ flex:1, display:"flex", flexDirection:"column", outline:"none", position:"relative", zIndex:1 }}>
      {screen === "home" && <HomeScreen dashboard={<Learning reduced={prefs.motion} {...{lang,events,progress,day,saved,savedOpen,toggleSavedPanel}} onRemove={removeItem} open={openModal} dailyQuiz={()=>{go("quiz"); setStartDaily(true);}} />} lang={lang} events={events} level={level} onOpenEvent={openModal} />}
      {screen === "timeline" && <TimelineScreen lang={lang} events={events} level={level} onOpenEvent={openModal} />}
      {screen === "chat" && <ChatScreen aiConsent={aiConsent} changeConsent={changeConsent} key={lang + (chatTopic?.id || "")} lang={lang} topic={chatTopic && { ...chatTopic, name: events.find(x => x.id === chatTopic.id)?.name || chatTopic.name }} onClearTopic={() => go("chat")} events={events} startItem={startItem} onStartConsumed={() => setStartItem(null)} />}
      {screen === "quiz" && <QuizScreen startDaily={startDaily} key={lang} day={day} progress={progress} finish={(id,score,daily,difficulty)=>update(p=>record(p,id,dayNumber(),score,daily,difficulty))} lang={lang} events={events} onOpenEvent={openModal} />}
      </main>

      {modalEvent && (
        <EventModal
          event={modalEvent}
          lang={lang}
          isHe={isHe}
          onClose={closeModal}
          onSave={() => { saveEvent(modal); closeModal(); }}
          onAsk={() => openEventAndGoChat(modal)}
        />
      )}

      <SettingsPanel aiConsent={aiConsent} changeConsent={changeConsent} events={events} open={settingsOpen} onClose={() => setSettingsOpen(false)} isHe={isHe}
        prefs={prefs} setPref={setPref} themePref={themePref} setThemePref={setThemePref} onReset={resetPrefs} />

      <AskPopup
        lang={lang}
        events={events}
        enabled={screen !== "chat" && screen !== "quiz" && !modal}
        onPick={item => { setStartItem(item); setChatTopic(null); go("chat"); }}
        onOpenChat={() => go("chat",lastTopic)}
      />

      <div className="hm-sr" role="status" aria-live="polite">{toast}</div>
      {toast && <div className="hm-toast" aria-hidden="true" style={{
        position:"fixed", bottom:90, left:"50%", transform:"translateX(-50%)",
        background:T.surface3, border:`1px solid ${T.borderStrong}`, borderRadius:10,
        padding:"9px 17px", fontSize:".82rem", color:T.text, zIndex:999, whiteSpace:"nowrap",
        pointerEvents:"none",
      }}>{toast}</div>}
    </div>
  );
}
