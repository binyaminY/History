import { useState, useEffect } from "react";
import { places, round, startYear } from "../places";
import { dailyTopic } from "../progress";

import TX from "../constants/translations";
import {datePage,loadEvents} from "../api/today";

function Today({lang,day,reduced}) {
  const he=lang==="he";
  const name=datePage(day,lang);
  const key="hm_today_"+lang;
  const [slides,setSlides]=useState(()=>{
    try {
      const saved=JSON.parse(localStorage.getItem(key));
      if(saved?.day===day && Array.isArray(saved.slides) && saved.slides.length && saved.slides.every(e=>typeof e?.text==="string" && typeof e.year==="string")) return saved.slides;
    } catch {}
    return null;
  });
  const [retry,setRetry]=useState(0);
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    if(slides) return;
    let active=true;
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),8000);
    const refresh=()=>setRetry(n=>n+1);
    window.addEventListener("online",refresh);
    setFailed(false);
    loadEvents(day,lang,controller.signal).then(row=>{
      if(!active) return;
      if(!row) return setFailed(true);
      setSlides(row);
      try { localStorage.setItem(key,JSON.stringify({slides:row,day})); } catch {}
    }).catch(()=>{if(active) setFailed(true)}).finally(()=>clearTimeout(timer));
    return ()=>{
      active=false;
      clearTimeout(timer);
      controller.abort();
      window.removeEventListener("online",refresh);
    };
  },[day,lang,key,slides,retry]);
  const [index,setIndex]=useState(0);
  const [paused,setPaused]=useState(false);
  const [hover,setHover]=useState(false);
  const count=slides?.length || 0;
  const playing=count>1 && !paused && !reduced;
  useEffect(()=>{
    if(!playing || hover) return;
    const id=setInterval(()=>{
      if(!document.hidden) setIndex(i=>(i+1)%count);
    },9000);
    return ()=>clearInterval(id);
  },[playing,hover,count]);
  function move(step){
    setPaused(true);
    setIndex(i=>(i+step+count)%count);
  }
  return <article className="hm-today" aria-label={he?"היום בהיסטוריה":"On this day"}
    onPointerEnter={e=>{if(e.pointerType==="mouse") setHover(true)}} onPointerLeave={()=>setHover(false)}
    onFocus={e=>{if(e.target.matches(":focus-visible")) setPaused(true)}}>
    <div className="hm-row hm-spread">
      <h2>{he?"היום בהיסטוריה":"On this day"} · {name}</h2>
      {count>1 && <small dir="ltr">{index+1} / {count}</small>}
    </div>
    {slides ? <div className="hm-slides" aria-live={playing?"off":"polite"}>
      {slides.map((item,i)=><p key={i} aria-hidden={i!==index}>
        <strong>{item.year}</strong> · {item.text}
      </p>)}
    </div> :
      failed ? <button onClick={()=>setRetry(n=>n+1)}>{he?"האירוע לא נטען · נסו שוב":"Could not load event · Retry"}</button> :
      <p>{he?"טוענים אירוע…":"Loading event…"}</p>}
    <div className="hm-row hm-spread">
      {count>1 && <div className="hm-row hm-slide-controls">
        <button aria-label={he?"האירוע הקודם":"Previous event"} onClick={()=>move(-1)}>{he?"→":"←"}</button>
        {!reduced && <button aria-label={playing?(he?"השהיה":"Pause"):(he?"הפעלה":"Play")}
          onClick={()=>{setHover(false);setPaused(v=>!v)}}>{playing?"Ⅱ":"▶"}</button>}
        <button aria-label={he?"האירוע הבא":"Next event"} onClick={()=>move(1)}>{he?"←":"→"}</button>
      </div>}
      <small><a target="_blank" rel="noreferrer" href={"https://"+lang+".wikipedia.org/wiki/"+encodeURIComponent(name.replaceAll(" ","_"))}>{he?"מקור האירועים":"Event source"}</a>
      {slides && <> · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a></>}</small>
    </div>
  </article>;
}

function OrderGame({events,t}){
  const [cards,setCards]=useState(()=>round(events));
  const [picked,choose]=useState([]);
  const done=picked.length===cards.length;
  const sorted=cards.slice().sort((a,b)=>a.year-b.year);
  return <>
    <p>{t("בחרו לפי שנת ההתחלה, מהמוקדם למאוחר","Pick by starting year, earliest first")}</p>
    <div className="hm-row">{cards.map(({item})=><button key={item.id} disabled={picked.includes(item.id)}
      onClick={()=>choose([...picked,item.id])}>{picked.includes(item.id) && (picked.indexOf(item.id)+1)+". "}{item.name}</button>)}</div>
    {done && <div role="status"><strong>{sorted.every((x,i)=>x.item.id===picked[i])?t("סדר מושלם!","Perfect order!"):t("הסדר הנכון","Correct order")}</strong>
      {sorted.map(({item})=><p key={item.id}>{item.year} · {item.name}</p>)}</div>}
    <div className="hm-row"><button disabled={!picked.length} onClick={()=>choose(picked.slice(0,-1))}>{t("ביטול בחירה","Undo")}</button>
      <button onClick={()=>{choose([]);setCards(round(events));}}>{t("סיבוב חדש","New round")}</button></div>
  </>;
}

function SavedList({lang,events,saved,open,onRemove}) {
  const tx=TX[lang];
  if (!saved.length) return <div role="status">
    <strong>{tx.savedEmpty}</strong>
    <small>{tx.savedEmptySub}</small>
  </div>;
  return <ul className="hm-saved" aria-label={tx.savedTitle}>
    {saved.map((item,index)=>{
      const event=events.find(e=>"ev-"+e.id===item.id);
      const name=event?.name || item.name;
      return <li key={item.id}>
        {event ? <button className="plain" onClick={()=>open(event.id)}>
          {name} <small>{event.year}</small>
        </button> : <span>{name}</span>}
        <button className="hm-remove" aria-label={(lang==="he"?"הסרה של ":"Remove ")+name}
          onClick={()=>onRemove(index)}>{lang==="he"?"הסרה":"Remove"}</button>
      </li>;
    })}
  </ul>;
}

export default function Learning({reduced,lang,events,progress:p,day,open,dailyQuiz,saved,savedOpen,toggleSavedPanel,onRemove}){
  const t=(he,en)=>lang==="he"?he:en;
  const [tool,setTool]=useState(-1);
  function chooseTool(next) {
    if(savedOpen) toggleSavedPanel(false);
    setTool(!savedOpen && tool===next ? -1 : next);
  }
  const [first,pick]=useState(p.last||"egypt");
  const [second,compare]=useState("rome");
  const [era,setEra]=useState("");
  const eras=[...new Set(events.map(x=>x.era))];
  const route=events.filter(e=>e.era===(eras.includes(era)?era:eras[0]))
    .sort((a,b)=>startYear(a.id,events)-startYear(b.id,events));
  const completed=events.filter(x=>p.best[x.id]!=null).length;
  const last=events.find(x=>x.id===p.last);
  const review=events.find(x=>x.id===p.review);
  const streak=p.day>=day-1?p.streak:0;
  const titles=[t("מסלולי למידה","Learning paths"),t("מפה","Map"),t("השוואה","Compare"),t("סדרו בזמן","Chronology"),t("הישגים","Badges")];
  const topic=id=>events.find(x=>x.id===id);
  const [lat,lon,he,en]=places[first] || places.egypt;
  function select(id,change,label){
    return <select aria-label={label} value={id} onChange={e=>change(e.target.value)}>
      {events.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}
    </select>;
  }
  const badges=[
    [completed>0,t("חידון ראשון","First quiz")],
    [completed>=5,t("חמישה נושאים","Five topics")],
    [Object.values(p.best).includes(12),t("ציון מושלם","Perfect score")],
    [(p.longest||streak)>=3,t("שלושה ימים ברצף","Three-day streak")]
  ];
  return <section className="hm-tools hm-learn">
    <Today reduced={reduced} key={lang+day} {...{day,lang}}/>
    <div className="hm-row hm-spread">
      <h2>{t("הלמידה שלי","My learning")}</h2>
      <small>{streak} {t("ימים ברצף","day streak")} · {p.points} {t("נקודות","points")} · {completed}/{events.length} {t("נושאים בחידונים","topics quizzed")}</small>
    </div>
    <progress value={completed} max={events.length} aria-label={t("התקדמות בחידונים","Quiz progress")}/>
    <div className="hm-row">
      {last && <button onClick={()=>open(last.id)}>{t("המשך","Resume")} · {last.name}</button>}
      <button className="primary" onClick={dailyQuiz}>{p.daily===day?"✓ ":""}{t("חידון יומי","Daily quiz")} · {dailyTopic(events,day).name}</button>
      {review && <button onClick={()=>open(review.id)}>{t("מומלץ לחזור על","Review")} · {review.name}</button>}
    </div>
    <div className="hm-row">
      {titles.map((title,i)=><button className="plain" key={i} aria-expanded={!savedOpen && tool===i} onClick={()=>chooseTool(i)}>{title}</button>)}
      <button className="plain" aria-expanded={savedOpen} aria-controls="saved-panel"
        onClick={()=>{setTool(-1);toggleSavedPanel(!savedOpen);}}>
        {TX[lang].savedLabel}{saved.length>0 && <span aria-hidden="true"> · {saved.length}</span>}
      </button>
    </div>
    <div id="saved-panel" hidden={!savedOpen} className="hm-panel">
      {savedOpen && <SavedList {...{lang,events,saved,open,onRemove}}/>}
    </div>
    {!savedOpen && tool>=0 && <div className="hm-panel">
      {tool===0 && <>
        <select aria-label={titles[0]} value={route[0].era} onChange={e=>setEra(e.target.value)}>{eras.map(x=><option key={x}>{x}</option>)}</select>
        <p>{t("קראו לפי הסדר והשלימו חידון בכל נושא","Read in order and finish a quiz on each topic")}</p>
        <div className="hm-row">{route.map((e,i)=><button key={e.id} onClick={()=>open(e.id)}>{p.best[e.id]!=null?"✓ ":i+1+". "}{e.name}</button>)}</div>
      </>}
      {tool===1 && <>
        <div className="hm-row">{select(first,pick,titles[1])}<button onClick={()=>open(first)}>{t(he,en)} · {topic(first)?.year}</button></div>
        <p>{t("מקום מרכזי בנושא על מפת ימינו","A key location on a present-day map")}</p>
        <iframe loading="lazy" title={t(he,en)} src={"https://www.openstreetmap.org/export/embed.html?bbox="+[lon-2,lat-1,lon+2,lat+1].join(",")+"&layer=mapnik&marker="+lat+","+lon}/>
      </>}
      {tool===2 && <div className="hm-pair">{[first,second].map((id,i)=><article key={i}>
        {select(id,i?compare:pick,titles[2]+" "+(i+1))}
        <strong>{topic(id)?.year} · {topic(id)?.era}</strong>
        <p>{topic(id)?.desc}</p>
        <button onClick={()=>open(id)}>{t("לקריאה","Read topic")}</button>
      </article>)}</div>}
      {tool===3 && <OrderGame key={lang} {...{events,t}}/>}
      {tool===4 && <>{badges.map(([earned,name])=><p key={name}>{earned?"🏅":"○"} {name}</p>)}<small>{t("ההתקדמות נשמרת בדפדפן זה","Progress is saved in this browser")}</small></>}
    </div>}
  </section>;
}
