import assert from "node:assert/strict";
import { build } from "esbuild";

const output = await build({entryPoints:["duplicates.js"], bundle:true, format:"esm", write:false});
const { matches, findPair, pairKey } = await import("data:text/javascript;base64," + Buffer.from(output.outputFiles[0].contents).toString("base64"));
const main = {category:"Ring", style:"Signet", cents:8900, extras:[], lineId:"a"};
const link = {category:"Charm", letter:"A", cents:3000, extras:[], parentId:"a"};
const sale = {id:"one", date:"2026-12-17", location:"BSC", organiser:"Stall", eventName:"Winter Fair",
  payment:"Cash", time:"2026-12-17T02:00:00.000Z", register:"a", items:[main,link]};
const other = {...sale, id:"two", register:"b", eventName:" winter  FAIR ", time:"2026-12-17T02:02:00.000Z",
  items:[{...link,parentId:"b"},{...main,lineId:"b"}]};
assert.equal(matches(sale,[other]).length,1);
for (const delta of [
 {id:"one"}, {register:"a"}, {time:"2026-12-17T02:02:00.001Z"}, {payment:"Card"},
 {date:"2026-12-18"}, {location:"Other"}, {organiser:"Another"}, {voided:true},
 {items:[main,{...link,cents:3100}]}, {items:[main,{...link,letter:"B"}]},
 {items:[main]}, {separateSales:["one"]},
]) assert.equal(matches(sale,[{...other,...delta}]).length,0);
for (const device of ["a","b"]) {
 assert.equal(findPair([other,sale],device,[])[0].id,"two");
 assert.equal(findPair([other,sale],device,[pairKey(sale,other)]),null);
}
assert.equal(findPair([other,sale],"c",[]),null);
console.log("Duplicate matching checks passed");
