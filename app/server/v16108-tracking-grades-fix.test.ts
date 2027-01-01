import {describe,it,expect} from "vitest";
import {readFileSync} from "node:fs";
const html=readFileSync("client/index.html","utf8");
describe("1.6.111 tracking name and grade entry fixes",()=>{
 it("tracking name wraps and badges sit under it",()=>{
  expect(html).toContain('style="white-space:normal;overflow-wrap:anywhere"');
  expect(html).not.toContain('<p class="font-bold truncate flex items-center gap-2">');
  expect(html).toContain('class="flex flex-wrap gap-1 mt-1.5"><span v-for="action in actionMeta"');
 });
 it("grade inputs select old value and never correct while typing",()=>{
  expect(html.split('@focus="selectScoreInput($event)" @input="validateScoreInput($event)"').length-1).toBe(8);
  const fn=html.slice(html.indexOf("function validateScoreInput"),html.indexOf("function selectGradeStudent"));
  expect(fn).not.toContain("clampScore"); expect(fn).not.toContain("notify(");
 });
 it("save toasts dedupe and sit above mobile nav",()=>{
  expect(html).toContain("toasts.value=toasts.value.filter(t=>!(t.message===message&&t.type===type))");
  expect(html).toContain("bottom-24 md:left-8 md:bottom-8");
  expect(html).toContain("إصدار التطبيق 1.6.111");
 });
});
