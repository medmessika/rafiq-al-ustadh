import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain browser core
await import("../client/guide-core.js");
const g=(globalThis as any).TeacherAssistantGuide;
const html=readFileSync(new URL("../client/index.html",import.meta.url),"utf8");
const gradle=readFileSync(new URL("../android/app/build.gradle",import.meta.url),"utf8");
describe("in-app usage guide (1.6.101)",()=>{
 it("covers all required topics with short numbered steps",()=>{
  expect(g.topics.map((t:any)=>t.key)).toEqual(['setup','subjects','import','grading','descriptive','tracking','timetable','seatingRandom','library','stats','prints','security','backup']);
  for(const t of g.topics){expect(t.steps.ar.length).toBeGreaterThanOrEqual(3);expect(t.steps.ar.length).toBeLessThanOrEqual(4);}
 });
 it("every topic translated in all six languages",()=>{
  for(const t of g.topics)for(const l of ['ar','en','fr','es','de','it']){expect(t.title[l]).toBeTruthy();expect(t.steps[l]).toHaveLength(t.steps.ar.length);expect(t.steps[l].every((x:string)=>x.length>5)).toBe(true);}
  for(const l of ['ar','en','fr','es','de','it'])expect(g.ui[l].guide).toBeTruthy();
 });
 it("search finds topics in Arabic and current language",()=>{
  expect(g.search('أفواجي','ar').map((t:any)=>t.key)).toContain('import');
  expect(g.search('supervisor','en').map((t:any)=>t.key)).toContain('tracking');
  expect(g.search('','ar')).toHaveLength(13);
 });
 it("first-open card per main section, dismissible and persisted, reset in settings",()=>{
  expect(Object.keys(g.viewTopic)).toEqual(expect.arrayContaining(['dashboard','students','grades','tracking','timetable','seating','lessonPlans','stats','prints']));
  expect(html).toContain('data-guide-card');expect(html).toContain('dismissGuideCard');
  expect(html).toContain("persistSetting('guide',settings.guide)");
  expect(html).toContain('data-settings-section="guide"');expect(html).toContain('resetGuide');expect(html).toContain('hideAllGuide');
  expect(html).toContain("guide:{seen:{}}");
 });
 it("experienced users are not cluttered on upgrade",()=>{
  expect(html).toContain("!rows.some(row=>row.key==='guide')");
  expect(html).toContain('settings.subjectProfiles?.profiles?.length');
 });
 it("descriptive primary card replaces grading card in primary",()=>{
  expect(html).toContain("view.value==='grades'&&currentStage()==='primary'");
 });
 it("version bumped",()=>{expect(gradle).toContain('versionCode 144');expect(gradle).toContain('versionName "1.6.111"');expect(html).toContain('إصدار التطبيق 1.6.111');});
});
