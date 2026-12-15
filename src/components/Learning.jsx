import { useState, useEffect } from "react";
import { places, round, startYear } from "../places";
import { dailyTopic } from "../progress";

function Today({lang,day}) {
  const date = new Date(day*86400000);
  const name = date.toLocaleDateString(lang,{day:"numeric",month:"long",timeZone:"UTC"});
  const path = date.toISOString().slice(5,10).replace("-","/");
  const [event,setEvent] = useState(null);
  useEffect(()=>{
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),7000);
    fetch("https://"+lang+".wikipedia.org/api/rest_v1/feed/onthisday/events/"+path,{signal:controller.signal})
      .then(r=>r.json()).then(data=>{
        const rows=data.events?.filter(x=>x.year>0 && x.text);
        if(rows?.length) setEvent(rows[day%rows.length]);
      }).catch(()=>{}).finally(()=>clearTimeout(timer));
    return ()=>{controller.abort();clearTimeout(timer);};
  },[lang,path,day]);
  const page = lang==="he" ? date.getUTCDate()+"_ב"+date.toLocaleDateString("he",{month:"long",timeZone:"UTC"}) :
    date.toLocaleDateString("en-US",{month:"long",day:"numeric",timeZone:"UTC"}).replace(" ","_");
  return <article>
    <strong>{name}</strong>
    {event && <p>{event.year} · {event.text}</p>}
    <a target="_blank" rel="noreferrer" href={"https://"+lang+".wikipedia.org/wiki/"+page}>{lang==="he"?"אירועי היום בוויקיפדיה":"This day on Wikipedia"}</a>
    {event && <small> · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA</a></small>}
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

export default function Learning({lang,events,progress:p,day,open,dailyQuiz}){
  const t=(he,en)=>lang==="he"?he:en;
  const [tool,setTool]=useState(-1);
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
  const titles=[t("היום בהיסטוריה","On this day"),t("מסלולי למידה","Learning paths"),t("מפה","Map"),t("השוואה","Compare"),t("סדרו בזמן","Chronology"),t("הישגים","Badges")];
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
    <div className="hm-row">{titles.map((title,i)=><button className="plain" key={i} aria-expanded={tool===i} onClick={()=>setTool(tool===i?-1:i)}>{title}</button>)}</div>
    {tool>=0 && <div className="hm-panel">
      {tool===0 && <Today key={lang+day} {...{day,lang}}/>}
      {tool===1 && <>
        <select aria-label={titles[1]} value={route[0].era} onChange={e=>setEra(e.target.value)}>{eras.map(x=><option key={x}>{x}</option>)}</select>
        <p>{t("קראו לפי הסדר והשלימו חידון בכל נושא","Read in order and finish a quiz on each topic")}</p>
        <div className="hm-row">{route.map((e,i)=><button key={e.id} onClick={()=>open(e.id)}>{p.best[e.id]!=null?"✓ ":i+1+". "}{e.name}</button>)}</div>
      </>}
      {tool===2 && <>
        <div className="hm-row">{select(first,pick,titles[2])}<button onClick={()=>open(first)}>{t(he,en)} · {topic(first)?.year}</button></div>
        <p>{t("מקום מרכזי בנושא על מפת ימינו","A key location on a present-day map")}</p>
        <iframe loading="lazy" title={t(he,en)} src={"https://www.openstreetmap.org/export/embed.html?bbox="+[lon-2,lat-1,lon+2,lat+1].join(",")+"&layer=mapnik&marker="+lat+","+lon}/>
      </>}
      {tool===3 && <div className="hm-pair">{[first,second].map((id,i)=><article key={i}>
        {select(id,i?compare:pick,titles[3]+" "+(i+1))}
        <strong>{topic(id)?.year} · {topic(id)?.era}</strong>
        <p>{topic(id)?.desc}</p>
        <button onClick={()=>open(id)}>{t("לקריאה","Read topic")}</button>
      </article>)}</div>}
      {tool===4 && <OrderGame key={lang} {...{events,t}}/>}
      {tool===5 && <>{badges.map(([earned,name])=><p key={name}>{earned?"🏅":"○"} {name}</p>)}<small>{t("ההתקדמות נשמרת בדפדפן זה","Progress is saved in this browser")}</small></>}
    </div>}
  </section>;
}
