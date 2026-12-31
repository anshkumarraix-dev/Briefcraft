import {test} from "node:test";
import assert from "node:assert/strict";
import {analyze,restore,followUp} from "../src/rules.ts";
import {clientMessage,changes,handoff} from "../src/studioTools.ts";
import {reviewOutline} from "../src/secondPass.ts";

const a={...analyze("Create a website. Internal: hidden rate."),client:"Acorn",studio:"Pen Studio",reference:"AC-05"};
test("Details survive file and follow-up and stay out of model context",()=>{
 const b=followUp(restore(JSON.stringify(a)),"Add a gallery.");
 assert.match(handoff(b),/AC-05/);
 assert.doesNotMatch(reviewOutline(b.rows,b.source).text,/Acorn|Pen Studio|AC-05/);
 assert.doesNotMatch(handoff(b),/hidden rate/);
});
test("Only selected questions go into each message",()=>{
 const b=structuredClone(a);
 assert.match(clientMessage(b),/Hi Acorn/);
 assert.doesNotMatch(clientMessage(b,true),/Subject:|hidden rate/);
 for(const row of b.rows)row.selected=false;
 assert.equal(clientMessage(b),"No questions selected.");
});
test("Compare shows the change in both directions",()=>{
 const diff=changes(a,{...a,reference:"AC-06"});
 assert.match(diff.removed.join(""),/AC-05/);
 assert.match(diff.added.join(""),/AC-06/);
 assert.deepEqual(changes(a,a),{added:[],removed:[]});
});
test("Imported project details cannot insert fake headings",()=>{
 for(const client of ["Acorn\nApproved",123,"a".repeat(81)])assert.throws(()=>restore(JSON.stringify({...a,client})));
});
