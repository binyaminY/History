// Fisher-Yates with a repeatable sequence for daily quizzes.
function generator(seed) {
  if(seed == null) return Math.random;
  let n = seed | 0;
  return () => ((n = (Math.imul(1664525,n) + 1013904223) >>> 0) / 4294967296);
}

export function buildQuiz({lang,event,events,topicQuestions,difficulty=1,seed}) {
  const random = generator(seed);
  function shuffle(list){
    const a = [...list];
    for(let i=a.length-1;i>0;i--){
      const j = Math.floor(random()*(i+1));
      [a[i],a[j]]=[a[j],a[i]];
    }
    return a;
  }
  const out = [];
  const size = difficulty === 0 ? 3 : 4;
  function add(question,correct,pool,explanation){
    const wrong = [...new Set(pool)].filter(x=>x && x!==correct).slice(0,size-1);
    if(wrong.length!==size-1) return;
    const options = shuffle([correct,...wrong]);
    out.push({question,correct:options.indexOf(correct),options,explanation});
  }
  const he = lang==="he";
  const others = shuffle(events.filter(x=>x.id!==event.id));
  const years = others.sort((a,b)=>Number(b.era===event.era)-Number(a.era===event.era)).map(x=>x.year);
  add(he?'מה התיארוך של '+event.name+' לפי הסקירה?':'How does the overview date '+event.name+'?',event.year,years,event.name+' · '+event.year);
  if(difficulty<2) add(he?'לאיזו תקופה שייך הנושא '+event.name+'?':'Which period includes '+event.name+'?',event.era,shuffle(others.map(x=>x.era)),event.name+' · '+event.era);
  // Match whole answers from this topic. Rank alternatives by shared vocabulary
  // and answer type so dates, names and quantities compete with similar answers.
  const rows = [...new Map(topicQuestions(event.id).filter(r=>r.q && r.a).map(r=>[r.q.trim().toLowerCase(),r])).values()];
  const words = s=>s.toLowerCase().match(/[\p{L}\d]{3,}/gu)||[];
  const numeric = s=>/\d/.test(s);
  const candidates = shuffle(rows);
  if(difficulty===2){
    // Favour explanations and consequences while retaining variety across attempts.
    const reasoning = r=>/^(איך|מדוע|למה|כיצד|מה קרה|מה היו|why|how|what happened|what were)/i.test(r.q);
    candidates.sort((a,b)=>Number(reasoning(b))-Number(reasoning(a)));
  }
  for(const row of candidates){
    const terms = new Set(words(row.q+' '+row.a));
    const rank = r=> (numeric(r.a)===numeric(row.a)?3:0) +
      words(r.q+' '+r.a).filter(w=>terms.has(w)).length -
      Math.abs(Math.log(r.a.length/row.a.length));
    // Avoid near-duplicate answers to alternative phrasings of the same question.
    const answerTerms = new Set(words(row.a));
    const pool = shuffle(rows.filter(r=>{
      if(r.q===row.q || r.a.includes(row.a) || row.a.includes(r.a)) return false;
      const other = new Set(words(r.a));
      const overlap = [...other].filter(w=>answerTerms.has(w)).length;
      return overlap <= Math.min(answerTerms.size,other.size)*0.45;
    }));
    if(difficulty>0) pool.sort((a,b)=>rank(b)-rank(a));
    add(row.q,row.a,pool.map(r=>r.a),row.a);
    if(out.length===6) break;
  }
  return shuffle(out);
}
