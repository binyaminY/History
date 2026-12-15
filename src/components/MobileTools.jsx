import {useState,useEffect} from "react";
import {Capacitor} from "@capacitor/core";
import {LocalNotifications as notifications} from "@capacitor/local-notifications";
import {dailyTopic,dayNumber} from "../progress";

const native = Capacitor.isNativePlatform();
const ids = Array.from({length:28},(_,i)=>({id:800+i}));

export default function MobileTools({he,events}) {
  const [enabled,setEnabled]=useState(null);
  const [error,setError]=useState(false);
  useEffect(()=>{
    if(native) notifications.getPending().then(({notifications:list})=>
      setEnabled(list.some(item=>ids.some(x=>x.id===item.id)))
    ).catch(()=>setError(true));
  },[]);
  async function toggle(){
    setEnabled(null);
    setError(false);
    try {
      if(enabled) await notifications.cancel({notifications:ids});
      else {
        if((await notifications.requestPermissions()).display!=="granted") throw Error();
        const now=new Date();
        const first=new Date(now);
        first.setHours(18,0,0,0);
        if(first<=now) first.setDate(first.getDate()+1);
        await notifications.schedule({notifications:ids.map(({id},i)=>{
          const at=new Date(first);
          at.setDate(first.getDate()+i);
          const topic=dailyTopic(events,dayNumber(at));
          return {id,title:he?"הנושא היומי בהיסטוריה":"Today in history class",
            body:topic.name+" · "+topic.year,schedule:{at}};
        })});
      }
      setEnabled(!enabled);
    } catch { setError(true); setEnabled(enabled); }
  }
  return <section style={{marginTop:16,lineHeight:1.6}}>
    {native && <button className="hm-action" disabled={enabled===null} onClick={toggle}>
      {enabled ? (he?"ביטול תזכורות":"Cancel reminders") :
        (he?"תזכורת לנושא היומי ב־18:00 למשך 28 ימים":"Daily topic at 6 pm for 28 days")}
    </button>}
    {error && <p role="alert">{he?"בדקו את הרשאות ההתראות במכשיר":"Check notification permissions on your device"}</p>}
    {native ? <details><summary style={{cursor:"pointer"}}>{he?"מדיניות פרטיות":"Privacy policy"}</summary>
      <iframe title={he?"מדיניות פרטיות":"Privacy policy"} src="/privacy.html" style={{width:"100%",height:"45vh",border:0}}/>
    </details> : <a href="/privacy.html" target="_blank" rel="noreferrer" style={{color:"var(--hm-accent)"}}>
      {he?"מדיניות פרטיות":"Privacy policy"}
    </a>}
  </section>;
}
