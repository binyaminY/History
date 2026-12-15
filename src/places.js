import {chapters} from "./constants/chapters.js";
// One illustrative location per topic, on present-day geography.
export const places = {
  ...Object.fromEntries(Object.entries(chapters).map(([id,c])=>[id,c.place])),
  egypt:[29.98,31.14,"גיזה","Giza"], mesopotamia:[32.54,44.42,"בבל","Babylon"],
  greece:[37.97,23.72,"אתונה","Athens"], persia:[29.93,52.89,"פרספוליס","Persepolis"],
  alexander:[40.76,22.52,"פלה","Pella"], rome:[41.89,12.49,"רומא","Rome"],
  china_han:[34.26,108.94,"שיאן","Xi’an"], islam:[21.42,39.83,"מכה","Mecca"],
  vikings:[55.75,9.42,"ילינג","Jelling"], crusades:[31.78,35.23,"ירושלים","Jerusalem"],
  mongols:[47.2,102.84,"קרקורום","Karakorum"], blackdeath:[43.77,11.25,"פירנצה","Florence"],
  renaissance:[43.77,11.25,"פירנצה","Florence"], columbus:[24.05,-74.5,"איי בהאמה","Bahamas"],
  ottoman:[41.01,28.98,"איסטנבול","Istanbul"], french_rev:[48.85,2.37,"פריז","Paris"],
  american_rev:[39.95,-75.15,"פילדלפיה","Philadelphia"], napoleon:[50.68,4.41,"וטרלו","Waterloo"],
  industrial:[53.48,-2.24,"מנצ׳סטר","Manchester"], ww1:[43.86,18.43,"סרייבו","Sarajevo"],
  holocaust:[50.03,19.2,"אושוויץ","Auschwitz"], ww2:[54.35,18.65,"גדנסק","Gdańsk"],
  dday:[49.37,-0.88,"נורמנדי","Normandy"], israel:[32.06,34.77,"תל אביב","Tel Aviv"],
  coldwar:[23.13,-82.36,"הוואנה","Havana"], moonlanding:[28.57,-80.65,"מרכז החלל קנדי","Kennedy Space Center"],
  berlin_wall:[52.52,13.38,"ברלין","Berlin"], ussr_collapse:[55.75,37.62,"מוסקבה","Moscow"],
  nelson_mandela:[-33.92,18.42,"קייפטאון","Cape Town"], internet:[46.23,6.05,"CERN","CERN"],
  nine_eleven:[40.71,-74.01,"ניו יורק","New York"]
};
export function startYear(id,events){
  const year=events.find(e=>e.id===id).year;
  if(id==="dday") return 1944;
  return Number(year.match(/\d+/)[0]) * (/BC|לפנה/.test(year)?-1:1);
}

export function round(events){
  const pool=events.slice();
  const selected=[];
  while(pool.length && selected.length<4){
    const [item]=pool.splice(Math.floor(Math.random()*pool.length),1);
    const year=startYear(item.id,events);
    if(!selected.some(x=>x.year===year)) selected.push({item,year});
  }
  if(selected.every((x,i)=>!i || selected[i-1].year<x.year)) selected.reverse();
  return selected;
}
