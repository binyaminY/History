import {test} from "node:test";
import assert from "node:assert/strict";
import {empty, record, dailyTopic, dayNumber} from "../src/progress.js";
import {places,round,startYear} from "../src/places.js";
import events from "../src/constants/events.js";
import {topicQuestions} from "../src/constants/faq/index.js";
import {buildQuiz} from "../src/quiz/buildQuiz.js";

for(const lang of ["he","en"]) for(const difficulty of [0,1,2]){
  test(lang+" quizzes, level "+difficulty,()=>{
    for(const event of events[lang]){
      const opts={event,lang,events:events[lang],difficulty,seed:150,topicQuestions:id=>topicQuestions(id,lang)};
      const questions=buildQuiz(opts);
      assert.equal(questions.length,6,event.id);
      assert.deepEqual(questions,buildQuiz(opts));
      assert.equal(new Set(questions.map(q=>q.question)).size,6);
      for(const q of questions){
        assert.equal(new Set(q.options).size,difficulty===0?3:4);
        assert.ok(q.options[q.correct]);
        assert.ok(q.explanation.includes(q.options[q.correct]));
        if(q.question!==undefined && q.explanation===q.options[q.correct]){
          const own=topicQuestions(event.id,lang).map(r=>r.a);
          assert.ok(q.options.every(x=>own.includes(x)));
        }
      }
    }
  });
}
test("same calendar day and topic across languages",()=>{
  const day=dayNumber(new Date(2026,11,15,23,59));
  assert.equal(dayNumber(new Date(2026,11,16)),day+1);
  assert.equal(dailyTopic(events.he,day).id,dailyTopic(events.en,day).id);
  assert.notEqual(dailyTopic(events.he,day).id,dailyTopic(events.he,day+1).id);
});
test("streak, review and best score survive repeated attempts",()=>{
  const a=record(record(empty,"rome",10), "rome",10,4,true,0);
  assert.equal(a.streak,1);
  assert.equal(a.review,"rome");
  assert.equal(a.daily,10);
  const b=record(a,"rome",11,12,false,2);
  assert.equal(b.review,null);
  assert.equal(b.points,16);
  const c=record(b,"rome",12,8,false,2);
  assert.equal(c.best.rome,12);
  assert.equal(c.streak,3);
  assert.equal(record(c,"egypt",14).longest,3);
  assert.equal(record(c,"egypt",14).streak,1);
});
test("all topics have a location and consistent chronology",()=>{
  for(const {id} of events.he){
    assert.ok(places[id],id);
    assert.equal(startYear(id,events.he),startYear(id,events.en));
  }
  assert.equal(startYear("rome",events.he),-27);
  assert.equal(startYear("dday",events.en),1944);
  for(let i=0;i<50;i++) assert.equal(new Set(round(events.he).map(x=>x.year)).size,4);
});

test("every expanded topic has searchable bilingual content and valid quiz answers",async()=>{
  const {allQuestions,searchQuestions}=await import("../src/constants/faq/index.js");
  const {chapters}=await import("../src/constants/chapters.js");
  for(const lang of ["en","he"]){
    assert.equal(new Set(events[lang].map(x=>x.id)).size,events[lang].length);
    assert.ok(allQuestions(lang).length>=905);
    for(const event of events[lang].filter(e=>e.isNew)){
      const own=topicQuestions(event.id,lang);
      assert.ok(own.length>=9);
      assert.ok(event.deep.includes(chapters[event.id].story[lang==="he"?0:1]));
      for(const row of own){
        assert.ok(row.a.trim() && row.q.endsWith("?"));
        assert.ok(searchQuestions(row.q,lang,event.id).some(x=>x.id===row.id && x.score===1),row.q);
      }
    }
  }
});
