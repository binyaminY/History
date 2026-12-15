// Snapshot of Wikidata item data (CC0), 2026-12-16.
// Keys are Gregorian MM-DD. Each row contains a year, item ID and two captions.
// P585 is a point in time, not necessarily the start of a multi-day event.
// P569 is a birth date. Only day-precision values are used.
import calendar from "../constants/calendar.json" with {type:"json"};

export function datePage(day,lang) {
  const date = new Date(day*86400000);
  return date.toLocaleDateString(lang==="he"?"he-IL":"en-US",{
    day:"numeric",month:"long",timeZone:"UTC"
  });
}

export function dailyEvents(day,lang) {
  const key = new Date(day*86400000).toISOString().slice(5,10);
  return calendar[key].map(([year,id,he,en])=>({
    year, text:lang==="he"?he:en,
    source:"https://www.wikidata.org/wiki/"+id
  }));
}
