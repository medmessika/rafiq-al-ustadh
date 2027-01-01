import {describe,it,expect} from "vitest";
import {readFileSync} from "node:fs";
const html=readFileSync("client/index.html","utf8");
describe("1.6.111 notes review in live tracking",()=>{
 it("tracking actions open dated notes list",()=>{
  expect(html).toContain('@click="openTrackingNotes"');
  expect(html).toContain("activeModal==='studentNotes'");
  expect(html).toContain('v-for="note in studentNotesList(notesListStudent.id)"');
  expect(html).toContain("formatDate(String(note.dateTime||note.createdAt||'').slice(0,10))");
 });
 it("edit delete add from list",()=>{
  expect(html).toContain('@click="editStudentNote(note)"');
  expect(html).toContain('@click="deleteStudentNote(note)"');
  expect(html).toContain('@click="addNoteFromList"');
  expect(html).toContain("if(!confirm('حذف هذه الملاحظة نهائيًا؟");
  expect(html).toContain("removeRecord('studentNotes',note.id)");
 });
 it("functions exposed and version bumped",()=>{
  expect(html).toContain("notesListStudent,openStudentNotes,openTrackingNotes,addNoteFromList,editStudentNote,deleteStudentNote");
  expect(html).toContain("إصدار التطبيق 1.6.111");
 });
});
