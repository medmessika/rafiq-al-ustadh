import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const indexHtml = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");

describe("التنقل المتجاوب", () => {
  it("يعرض شريط التنقل السفلي حتى عرض الجهاز اللوحي", () => {
    expect(indexHtml).toContain("@media (max-width: 1199px)");
    expect(indexHtml).toContain(".bottom-nav { display:grid !important;");
    expect(indexHtml).toContain("grid-template-columns:repeat(4,minmax(0,1fr))");
    expect(indexHtml).toContain("padding:1rem .9rem calc(102px + env(safe-area-inset-bottom)) !important");
  });

  it("يبقي كل وظائف التطبيق قابلة للوصول من شريط هاتف دون تداخل", () => {
    expect(indexHtml).toContain("const mobileNavItems = navItems.filter(item=>['dashboard','tracking','grades'].includes(item.key));");
    expect(indexHtml).toContain("const mobileMoreItems = [...navItems.filter(item=>!mobileNavItems.some");
    expect(indexHtml).toContain("{key:'random',label:'القرعة',icon:'✦',isAction:true}");
    expect(indexHtml).toContain("const mobileMenuOpen = ref(false);");
    expect(indexHtml).toContain("mobile-more-panel");
    expect(indexHtml).not.toContain("mobile-utility-bar");
    expect(indexHtml).toContain("@click=\"navigate(item.key)\"");
    expect(indexHtml).toContain("key:'grades'");
    expect(indexHtml).toContain("key:'grades'");
    expect(indexHtml).not.toContain("☰ المهام");
    expect(indexHtml).not.toContain("☰ كل المهام");
    expect(indexHtml).toContain("function toggleMobileMenu() { mobileMenuOpen.value=!mobileMenuOpen.value; }");
    expect(indexHtml).toContain('@click="toggleMobileMenu"');
    expect(indexHtml).toContain('@click="openMobileMoreItem(item)"');
    expect(indexHtml).toContain("function openMobileMoreItem(item) { mobileMenuOpen.value=false; if(item.isAction && item.key==='random') return openRandomDraw(); navigate(item.key); }");
    expect(indexHtml).toContain('aria-label="التنقل الرئيسي"');
    expect(indexHtml).toContain("mobileMenuOpen.value=false;");
  });

  it("يضبط بطاقات لوحة المتابعة وأيقوناتها بحجم أكثر إحكاماً على الهاتف", () => {
    expect(indexHtml).toContain("@media (max-width:640px){");
    expect(indexHtml).toContain("section[v-if=\"view==='dashboard'\"]>div.grid>.g-card{padding:.8rem!important;border-radius:15px}");
    expect(indexHtml).toContain("section[v-if=\"view==='dashboard'\"] .action-dot{width:34px;height:34px");
    expect(indexHtml).toContain("section[v-if=\"view==='dashboard'\"] .stat-number{margin-top:.7rem!important;font-size:1.72rem");
    expect(indexHtml).toContain("section[v-if=\"view==='dashboard'\"]>section.g-card .action-row{padding:.65rem!important");
    expect(indexHtml).toContain(".g-input{min-height:40px;padding:.58rem .72rem;border-radius:11px");
    expect(indexHtml).toContain(".g-btn{min-height:40px;padding:.55rem .76rem;border-radius:11px");
  });
});
