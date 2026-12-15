// Public, anonymous MediaWiki Action API. Never send cookies or conversation history.
export async function wikipedia(question, lang) {
  const language = lang === "en" ? "en" : "he";
  // Reduce accidental disclosure in public search URLs. Keep historical years.
  const keywords = question.replace(/\S+@\S+|https?:\/\/\S+|\+?\d(?:[\s().-]*\d){8,}/gi, " ");
  const terms = keywords.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  const stop = new Set("מה מי הוא היא היו היה הייתה זה איך כיצד מדוע למה מתי איפה מהו מהי של על את לי ספר הסבר the is a an of was were in who what when how did why about".split(" "));
  const search = terms.filter(t=>!stop.has(t)).slice(0,10).join(" ");
  if (!search) return [];
  const params = new URLSearchParams({
    action:"query",generator:"search",gsrsearch:search,gsrlimit:"2",
    prop:"extracts",exintro:"1",explaintext:"1",exchars:"500",exlimit:"2",
    format:"json",formatversion:"2",origin:"*"
  });
  const controller = new AbortController();
  const timeout = setTimeout(()=>controller.abort(),4500);
  try {
    const response = await fetch("https://"+language+".wikipedia.org/w/api.php?"+params,{
      credentials:"omit",referrerPolicy:"no-referrer",signal:controller.signal,
      headers:{"Api-User-Agent":"HistoryWithBen/1.0 (https://history-rosy-eight.vercel.app/)"}
    });
    if (!response.ok) return [];
    const pages = (await response.json()).query?.pages || [];
    return pages.filter(p=>p.extract && p.title && Number.isInteger(p.pageid))
      .sort((a,b)=>a.index-b.index).slice(0,2)
      .map(p=>({id:p.pageid,title:p.title,extract:p.extract.slice(0,550)}));
  } catch { return []; }
  finally {clearTimeout(timeout);}
}
