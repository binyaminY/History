import {test} from "node:test";
import assert from "node:assert/strict";
import {datePage,selectEvents} from "../src/api/today.js";
test("calendar dates support leap days and year boundaries",()=>{
  const day=Date.UTC(2024,1,29)/86400000;
  assert.equal(datePage(day,"he"),"29 בפברואר");
  assert.equal(datePage(day+1,"en"),"March 1");
  assert.equal(datePage(Date.UTC(2026,11,31)/86400000+1,"he"),"1 בינואר");
});
test("only dated events, not births, are shown",()=>{
  assert.equal(selectEvents("== אירועים היסטוריים ביום זה ==\n1800 – אירוע\n== נולדו ==\n1900 – אחר",1)[0].text,"אירוע");
  assert.equal(selectEvents("== Events ==\n=== Early ===\n123 – Example\n== Births ==\n321 – Other",1)[0].year,"123");
  assert.equal(selectEvents("== Births ==\n123 – Other",1),null);
});

test("daily carousel selects up to five distinct rows in stable order",()=>{
  const page="== Events ==\n"+Array.from({length:12},(_,i)=>(1900+i)+" – Sample").join("\n");
  const events=selectEvents(page,42);
  assert.equal(new Set(events.map(e=>e.year)).size,5);
  assert.deepEqual(events,selectEvents(page,42));
});
