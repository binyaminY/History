import {test} from "node:test";
import assert from "node:assert/strict";
import {datePage,selectEvent} from "../src/api/today.js";
test("calendar dates support leap days and year boundaries",()=>{
  const day=Date.UTC(2024,1,29)/86400000;
  assert.equal(datePage(day,"he"),"29 בפברואר");
  assert.equal(datePage(day+1,"en"),"March 1");
  assert.equal(datePage(Date.UTC(2026,11,31)/86400000+1,"he"),"1 בינואר");
});
test("only dated events, not births, are shown",()=>{
  assert.equal(selectEvent("== אירועים היסטוריים ביום זה ==\n1800 – אירוע\n== נולדו ==\n1900 – אחר",1).text,"אירוע");
  assert.equal(selectEvent("== Events ==\n=== Early ===\n123 – Example\n== Births ==\n321 – Other",1).year,"123");
  assert.equal(selectEvent("== Births ==\n123 – Other",1),null);
});
