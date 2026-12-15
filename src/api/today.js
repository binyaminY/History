export function datePage(day,lang) {
  const date = new Date(day*86400000);
  return date.toLocaleDateString(lang==="he"?"he-IL":"en-US",{
    day:"numeric",month:"long",timeZone:"UTC"
  });
}

export function selectEvents(extract,day) {
  const section = extract.split(/^==\s*(?:אירועים[^=]*|Events)\s*==\s*$/mi)[1]?.split(/^==[^=]/m)[0];
  if (!section) return null;
  const rows = section.split("\n").map(line=>line.trim().match(/^(\d{1,4})\s*[-–—−]\s*(.+)$/))
    .filter(row=>row && +row[1]>0 && row[2].length<=320);
  if (!rows.length) return null;
  const short = rows.filter(row=>row[2].length<=160);
  const pool = short.length>=5 ? short : rows;
  const count = Math.min(5,pool.length);
  return Array.from({length:count},(_,i)=>{
    const [,year,text] = pool[(day+Math.floor(i*pool.length/count))%pool.length];
    return {year,text};
  });
}

export async function loadEvents(day,lang,signal) {
  const params = new URLSearchParams({action:"query",titles:datePage(day,lang),prop:"extracts",
    explaintext:"1",redirects:"1",format:"json",formatversion:"2",origin:"*"});
  const res=await fetch("https://"+lang+".wikipedia.org/w/api.php?"+params,{
    signal,credentials:"omit",referrerPolicy:"no-referrer",
    headers:{"Api-User-Agent":"HistoryWithBen/1.0 (https://history-rosy-eight.vercel.app/)"}
  });
  if (!res.ok) throw Error("Wikipedia unavailable");
  return selectEvents((await res.json()).query?.pages?.[0]?.extract || "",day);
}
