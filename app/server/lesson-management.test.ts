import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const indexHtml = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");

describe("إدارة دروس كراس النصوص", () => {
  it("يجهز نموذج الدرس عند التعديل ويحفظه بالمعرف نفسه", () => {
    expect(indexHtml).toContain("function openLessonEdit(lesson)");
    expect(indexHtml).toContain("id:lesson.id");
    expect(indexHtml).toContain("const editing=!!lessonForm.id");
    expect(indexHtml).toContain("تم تعديل الدرس في دفتر النصوص والكراس اليومي.");
  });

  it("يطلب تأكيداً قبل حذف درس محفوظ ويوفر أزرار الإدارة في القائمة", () => {
    expect(indexHtml).toContain("function deleteLesson(lesson,force=false)");
    expect(indexHtml).toContain("حذف درس «${lesson.topic||'بدون عنوان'}»؟");
    expect(indexHtml).toContain("edit.textContent='تعديل';remove.textContent='حذف'");
    expect(indexHtml).toContain("function cancelLessonEdit()");
  });

  it("لا يعيد تعديل نصوص نموذج الدرس دون حاجة أثناء مراقبة تغيّر الواجهة", () => {
    expect(indexHtml).toContain("title&&title.textContent!==nextTitle");
    expect(indexHtml).toContain("saveButton&&saveButton.textContent!==nextSaveLabel");
    expect(indexHtml).toContain("openLessons:()=>{showOnboarding.value=false;view.value='prints';printTab.value=currentStage()==='primary'?'record':'lessons'");
  });
});
