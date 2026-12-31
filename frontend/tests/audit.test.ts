import {test} from "node:test";
import assert from "node:assert/strict";
import {analyze, checks, questions, format, decide} from "../src/rules.ts";
import {publicExcerpt, reviewOutline, reconcileReview} from "../src/secondPass.ts";

test("audit payment contradiction has exact evidence and is not confirmed",()=>{
 const source="Build a fashion store. I don't want online payments right now, although customers should be able to pay using UPI and credit cards. Create something similar to Myntra. Delivery: 15 January.";
 const d=analyze(source);
 const conflict=d.rows.filter(r=>r.kind==="Conflict");
 assert.equal(conflict.length,2);
 assert.equal(conflict[0].key,"payment-boundary");
 for(const r of d.rows) if(r.quote) assert.equal(source.slice(r.start,r.start+r.quote.length),r.quote);
 assert.ok(d.rows.some(r=>r.kind==="Constraints"&&r.quote.includes("15 January")));
 assert.ok(d.rows.some(r=>r.kind==="Unclear"&&r.quote.includes("Myntra")));
 assert.doesNotMatch(checks(d.rows).map(r=>r.check).join(" "), /UPI|credit cards|Myntra/);
 assert.throws(()=>decide(d,conflict[0],"No online payments but accept UPI","Excluded"));
 const next=decide(d,conflict[0],"No online payments at launch","Excluded");
 assert.equal(next.rows.filter(r=>r.kind==="Conflict"&&!r.removed&&!r.reply).length,0);
 assert.match(format(next),/No online payments at launch/);
});
test("different explicitly named payment methods are not contradictory",()=>{
 const d=analyze("Build a store. No credit cards. Accept UPI.");
 assert.ok(!d.rows.some(r=>r.kind==="Conflict"));
 assert.ok(d.rows.some(r=>r.kind==="Agreed work"&&r.text.includes("UPI")));
});
test("conditional payment exception stays open",()=>{
 const d=analyze("Build a store. No payments except UPI.");
 assert.ok(d.rows.some(r=>r.kind==="Unclear"&&r.quote.includes("UPI")));
});
test("authentication synonyms conflict",()=>{
 const d=analyze("Build a website. No login, but customers should sign in.");
 assert.equal(d.rows.filter(r=>r.kind==="Conflict").length,2);
});
test("reference is not a product requirement",()=>{
 const d=analyze("Build a site like Stripe, but no payments.");
 assert.ok(d.rows.some(r=>r.kind==="Unclear"&&r.text.includes("Stripe")));
 assert.ok(d.rows.some(r=>r.kind==="Excluded"&&r.text.includes("payments")));
});
test("review finding reopens a previously confirmed requirement, never silently approves it",()=>{
 const d=analyze("Create a store. Add a customer dashboard.");
 const existing=d.rows.find(r=>r.text.includes("dashboard"))!;
 const suggestion={...existing,id:"fixture-review",kind:"Unclear" as const,ai:true,selected:true,question:"Which dashboard actions are required?"};
 const rows=reconcileReview(d.rows,[suggestion]);
 assert.equal(rows.find(r=>r.id===existing.id)?.kind,"Unclear");
 assert.equal(d.rows.find(r=>r.id===existing.id)?.kind,"Agreed work");
 assert.equal(suggestion.related,undefined);
 assert.doesNotMatch(checks(rows).map(r=>r.check).join(" "),/dashboard/);
 const next=decide({...d,rows},rows.find(r=>r.id===suggestion.id)!,"Add order history dashboard","Agreed work");
 assert.equal(next.rows.find(r=>r.id===existing.id)?.removed,true);
 assert.match(format(next),/Add order history dashboard/);
});
test("credential-shaped fixture does not enter client export or external excerpt",()=>{
 const fake="sb_secret_"+"fixture".repeat(5);
 const d=analyze("Build a website. Add a note "+fake+".");
 const excerpt=publicExcerpt(d.source);
 assert.ok(!excerpt.includes(fake));
 assert.ok(!format(d).includes(fake));
 assert.ok(!reviewOutline(d.rows,excerpt).text.includes(fake));
});
test("design handoff retains standalone date and has concrete checks",()=>{
 const d=analyze("Design a logo and six labels. Provide editable source files. No website. Budget ₹18,000. Delivery by 20 January.");
 assert.ok(d.rows.some(r=>r.kind==="Constraints"&&r.quote.includes("20 January")));
 assert.ok(questions(d.rows).some(r=>r.key==="delivery-year"));
 assert.match(checks(d.rows).map(r=>r.check).join(" "),/editable|native file/);
 assert.match(checks(d.rows).map(r=>r.check).join(" "),/dieline/);
 assert.ok(d.rows.some(r=>r.kind==="Excluded"&&r.quote.includes("website")));
});
