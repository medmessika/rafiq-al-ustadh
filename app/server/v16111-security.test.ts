import {describe,it,expect} from "vitest";
import {readFileSync} from "node:fs";
await import("../client/backup-core.js");
const html=readFileSync("client/index.html","utf8");
const build=readFileSync("scripts/build-android-web.mjs","utf8");
const gradle=readFileSync("android/app/build.gradle","utf8");
const main=readFileSync("android/app/src/main/java/dz/messika/teacherassistant/latest/MainActivity.java","utf8");
const privacy=readFileSync("android/app/src/main/java/dz/messika/teacherassistant/latest/PrivacyPlugin.java","utf8");
const core=(globalThis as any).TeacherAssistantBackup;
describe("1.6.111 security round",()=>{
 it("encrypted backup roundtrip and wrong password",async()=>{
  const payload={format:"teacher-assistant-backup",version:5,stores:{students:[{id:1,name:"تجريبي"}]}};
  const enc=await core.encryptPayload(payload,"password-123");
  expect(core.isEncryptedPayload(enc)).toBe(true);
  expect(JSON.stringify(enc)).not.toContain("تجريبي");
  expect(await core.decryptPayload(enc,"password-123")).toEqual(payload);
  await expect(core.decryptPayload(enc,"wrong-password")).rejects.toThrow("غير صحيحة");
 });
 it("privacy defaults and UI",()=>{
  expect(html).toContain("privacy:{hideNoteNotificationText:true,flagSecure:false,hideStudentPhotos:false}");
  expect(html).toContain("لديك تذكير بملاحظة داخل التطبيق");
  expect(html).toContain("visibility:0");
  expect(html).toContain("backupPassword,backupPasswordConfirm,savePrivacySettings,checkForAppUpdate");
  expect(html).toContain("console.error=()=>{}");
 });
 it("libraries bundled locally in android build",()=>{
  for(const name of ["tailwind-browser.js","vue.global.prod.js","dexie.min.js","xlsx.full.min.js","jszip.min.js","html2canvas.min.js","jspdf.umd.min.js"])expect(build).toContain(name);
  expect(build).toContain("./vendor/tailwind-browser.js");
 });
 it("flag secure native and version",()=>{
  expect(main).toContain("registerPlugin(PrivacyPlugin.class)");
  expect(privacy).toContain("FLAG_SECURE");
  expect(html).toContain("إصدار التطبيق 1.6.111");
  expect(gradle).toContain('versionName "1.6.111"');
  expect(gradle).toContain("versionCode 144");
 });
});
