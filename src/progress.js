export function dayNumber(date = new Date()) {
  return Date.UTC(date.getFullYear(),date.getMonth(),date.getDate()) / 86400000;
}

export const empty = {best:{}, streak:0, count:0, points:0};
export function readProgress(){
  try {
    const data = JSON.parse(localStorage.getItem("hm_progress"));
    if(data?.best && typeof data.best === "object") return {...empty,...data};
  } catch {}
  return empty;
}

export function record(p,id,day,score,daily,difficulty){
  const next = {...p,last:id,day,streak:p.day===day ? p.streak : p.day===day-1 ? p.streak+1 : 1};
  next.longest = Math.max(p.longest || 0,next.streak);
  if(score === undefined) return next;
  const best = {...p.best,[id]:Math.max(score,p.best[id] || 0)};
  return {...next,best,count:p.count+1,points:p.points+score,difficulty,
    daily:daily ? day : p.daily, review:score<8 ? id : p.review===id ? null : p.review};
}

export function dailyTopic(events,day){
  return [...events].sort((a,b)=>a.id.localeCompare(b.id))[day%events.length];
}
