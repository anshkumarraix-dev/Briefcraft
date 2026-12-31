import {test} from "node:test";
import assert from "node:assert/strict";
import {analyze} from "../src/rules.ts";
import {publicExcerpt,reviewOutline} from "../src/secondPass.ts";

test("Private notes stay out of the request and local draft",()=>{
 const d=analyze("Add a gallery. Internal: marker. Add a logo.");
 const source=publicExcerpt(d.source);
 assert.match(source,/gallery/);
 assert.doesNotMatch(source+reviewOutline(d.rows,source).text,/marker/);
});
test("Removed evidence and prior model suggestions stay out of the second pass",()=>{
 const d=analyze("Add a gallery. Design a logo.");
 const outline=reviewOutline([...d.rows,{...d.rows[0],text:"model item",ai:true}],"Design a logo.");
 assert.match(outline.text,/logo/);
 assert.doesNotMatch(outline.text,/gallery|model item/);
});
