import {test} from "node:test";
import assert from "node:assert/strict";
import {datePage,dailyEvents} from "../src/api/today.js";
test("calendar dates support leap days and year boundaries",()=>{
  const day=Date.UTC(2024,1,29)/86400000;
  assert.equal(datePage(day,"he"),"29 בפברואר");
  assert.equal(datePage(day+1,"en"),"March 1");
  assert.equal(datePage(Date.UTC(2026,11,31)/86400000+1,"he"),"1 בינואר");
  assert.deepEqual(dailyEvents(day+1,"he"),dailyEvents(Date.UTC(2025,2,1)/86400000,"he"));
});
test("five bilingual records with matching source links on every calendar day",()=>{
  const start=Date.UTC(2024,0,1)/86400000;
  for(let day=start;day<start+366;day++){
    const he=dailyEvents(day,"he"),en=dailyEvents(day,"en");
    assert.equal(he.length,5);
    assert.equal(new Set(he.map(e=>e.source)).size,5);
    he.forEach((event,i)=>{
      assert.match(event.source,/^https:\/\/www\.wikidata\.org\/wiki\/Q\d+$/);
      assert.equal(event.source,en[i].source);
      assert.equal(event.year,en[i].year);
      assert.ok(event.text.trim() && en[i].text.trim());
    });
  }
});
test("December 16 links to the record for the Boston Tea Party",()=>{
  const items=dailyEvents(Date.UTC(2026,11,16)/86400000,"he");
  assert.ok(items.some(e=>e.year===1773 && e.source.endsWith("/Q19024") && e.text.includes("בוסטון")));
});
