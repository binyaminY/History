import {chapterEvents} from "../src/constants/chapters.js";
import test from "node:test";
import assert from "node:assert/strict";
import {createServer} from "vite";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";

test("render all main views and a linked topic in both languages", async ()=>{
  const server=await createServer({server:{middlewareMode:true,ws:false,hmr:false,watch:null},appType:"custom"});
  try{
    globalThis.history={state:null};
    globalThis.document={documentElement:{dataset:{}}};
    globalThis.window={location:{hash:""},matchMedia:()=>({matches:false})};
    const App=(await server.ssrLoadModule("/src/App.jsx")).default;
    for(const lang of ["he","en"]){
      globalThis.localStorage={getItem:k=>k==="hm_lang"?lang:null};
      for(const route of ["home","timeline","saved","chat","quiz","topic/rome", ...chapterEvents(lang).map(event=>"topic/"+event.id)]){
        window.location.hash="#/"+route;
        const markup=renderToStaticMarkup(createElement(App));
        assert.ok(markup.includes('id="main"'));
        if(route==="home") assert.ok(markup.includes(lang==="he"?"הלמידה שלי":"My learning"));
        if(route.startsWith("topic/")) assert.ok(markup.includes("britannica.com"));
      }
    }
  } finally {await server.close();}
});
