import { describe,it,expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
// @ts-ignore
import core from "../client/documents-round-core.js";
const html=readFileSync(resolve(process.cwd(),"client/index.html"),"utf8");
describe("1.6.101 documents round",()=>{
 it("monthly from recorded then planned",()=>{expect(core.monthlyRows([{dateISO:"2026-12-03",groupId:1,topic:"درس"}],[],"2026-12",1)[0].source).toBe("مسجل");expect(core.monthlyRows([],[{units:[{title:"وحدة",lessons:[{title:"مخطط"}]}]}],"2026-12",0)[0].source).toBe("مخطط");});
 it("training log",()=>{const log=core.addTrainingEntry([],{dateISO:"2026-12-31",type:"إرشادات المفتش",title:"زيارة",content:"نص"});expect(log).toHaveLength(1);expect(html).toContain("trainingLog:[]");expect(html).toContain("persistSetting('trainingLog'");});
 it("primary hides textbook, seating renamed, badges visible",()=>{expect(html).toContain("currentStage()==='primary'?{key:'record'");expect(html).toContain('v-if="currentStage()!==\'primary\'" class="g-card p-5 md:p-6"><div class="flex items-center justify-between mb-4"><div><h3 class="font-black text-xl">كراس النصوص');expect(html).toContain("label:'مخطط الجلوس'");expect(html).not.toContain('class="hidden sm:flex gap-1"');expect(html).toContain('class="flex flex-wrap gap-1 mt-1.5"');});
 it("prints tabs and pdf",()=>{expect(html).toContain("label:'التوزيع الشهري'");expect(html).toContain("label:'دفتر التكوين'");expect(html).toContain("exportMonthlyDistributionPdf");expect(html).toContain("exportTrainingLogPdf");expect(html).toContain("إصدار التطبيق 1.6.111");});
});
