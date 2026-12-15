import test from "node:test";
import assert from "node:assert/strict";
import handler from "../api/chat.js";

test("chat rejects invalid input and respects both quota errors without calling AI",async t=>{
  const env={...process.env,GROQ_API_KEY:"mock",UPSTASH_REDIS_REST_URL:"https://mock.invalid",UPSTASH_REDIS_REST_TOKEN:"mock"};
  t.mock.property(process,"env",env);
  let result=1;
  const mock=t.mock.method(globalThis,"fetch",async (url,opts)=>{
    assert.equal(url,"https://mock.invalid/pipeline");
    const commands=JSON.parse(opts.body);
    assert.equal(commands.length,1);
    assert.equal(commands[0][0],"EVAL");
    return Response.json([{result}]);
  });
  const res={status(n){this.code=n;return this;},json(value){return value;}};
  const req={method:"POST",body:{kind:"chat",lang:"en",question:""},headers:{}};
  await handler(req,res);
  assert.equal(res.code,400);
  assert.equal(mock.mock.callCount(),0);
  req.body.question="Who was Cleopatra?";
  assert.match((await handler(req,res)).error,/your|reached/i);
  assert.equal(res.code,429);
  result=2;
  assert.match((await handler(req,res)).error,/site/i);
  assert.equal(res.code,429);
  result=null;
  await handler(req,res);
  assert.equal(res.code,503);
  assert.equal(mock.mock.callCount(),3);
});

import {officeAnswer} from "../src/officeAnswer.js";

test("current office claims never turn a past appointment into a present one", async ()=>{
  const question="לא אחי, גדי אייזנקוט הוא ראש הממשלה כיום";
  const result=await handler({method:"POST",body:{kind:"chat",lang:"he",question}}, {json:v=>v});
  assert.match(result.text,/גדי איזנקוט הוא ראש ממשלת ישראל/);
  for (const q of ["מי ראש הממשלה כיום?", "מי ראש ממשלת ישראל?", "מי זה ראש הממשלה של ישראל?", "האם נתניהו ראש הממשלה כיום?", "מי הוא גדי איזנקוט?"]) {
    assert.equal(officeAnswer(q,"he"),result.text);
  }
  assert.doesNotMatch(officeAnswer("מי ראש ממשלת בריטניה כיום?", "he"),/איזנקוט/);
  assert.equal(officeAnswer("מי היה ראש ממשלת ישראל בשנת 1973?", "he"),null);
  assert.match(officeAnswer("מי הרמטכ״ל היום?", "he"),/אין לי גישה/);
  assert.match(officeAnswer("Is Gadi Eisenkot prime minister today?", "en"),/Eisenkot is the Prime Minister of Israel/);
  assert.equal(officeAnswer("מי היה ראש הממשלה בשנת 1973?", "he"),null);
});

test("past officeholders are not intercepted by current-office fallback",()=>{
  assert.equal(officeAnswer("מי ראש הממשלה הראשון של ישראל?", "he"), null);
  assert.equal(officeAnswer("Who is the previous prime minister of Israel?", "en"), null);
});

test("quota reads daily usage without reserving a question",async t=>{
  t.mock.property(process,"env",{...process.env,UPSTASH_REDIS_REST_URL:"https://mock.invalid",UPSTASH_REDIS_REST_TOKEN:"mock"});
  const mock=t.mock.method(globalThis,"fetch",async()=>Response.json([{result:["3", "4"]}]));
  const reply=await handler({method:"POST",headers:{},body:{kind:"quota"}},{setHeader(){},json:v=>v});
  assert.equal(reply.remaining,reply.limit-3);
  assert.equal(reply.siteFull,false);
  assert.deepEqual(JSON.parse(mock.mock.calls[0].arguments[1].body).map(x=>x[0]),["MGET"]);
});
