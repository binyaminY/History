import test from "node:test";
import assert from "node:assert/strict";
import {wikipedia} from "../src/api/wikipedia.js";

test("Wikipedia uses anonymous search and sorts by relevance",async t=>{
  const mock=t.mock.method(globalThis,"fetch",async()=>Response.json({query:{pages:[
    {index:2,pageid:4,title:"Second",extract:"Two"},
    {index:1,pageid:2,title:"First",extract:"One"}
  ]}}));
  const rows=await wikipedia("Who was Julius Caesar?", "en");
  const [url,opts]=mock.mock.calls[0].arguments;
  assert.equal(new URL(url).hostname,"en.wikipedia.org");
  assert.equal(new URL(url).searchParams.get("gsrsearch"),"julius caesar");
  assert.equal(opts.credentials,"omit");
  assert.deepEqual(rows.map(x=>x.id),[2,4]);
});
test("no retry or paid fallback on Wikipedia rate limit",async t=>{
  const mock=t.mock.method(globalThis,"fetch",async()=>new Response(null,{status:429}));
  assert.deepEqual(await wikipedia("מי זה?", "he"),[]);
  assert.deepEqual(await wikipedia("מי זה נפוליאון?", "he"),[]);
  assert.equal(mock.mock.callCount(),1);
});

test("avoid common contact details in Wikipedia search terms",async t=>{
  const mock=t.mock.method(globalThis,"fetch",async()=>Response.json({}));
  await wikipedia("רומא 1945 name@example.org 050-1234567", "he");
  assert.equal(new URL(mock.mock.calls[0].arguments[0]).searchParams.get("gsrsearch"),"רומא 1945");
});
