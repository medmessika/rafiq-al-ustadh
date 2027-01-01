from pathlib import Path
import re

target = Path('/home/ubuntu/teacher-assistant-web-v2/client/index.html')
html = target.read_text()

replacement = r'''async function renderPdf(inner,title,filename,landscape=false,download=true,fitSinglePage=false){const area=document.getElementById('pdf-render-area');area.innerHTML=inner;area.style.width=landscape?'1123px':'794px';try{const canvas=await capturePdfArea(area);const {jsPDF}=window.jspdf;const pdf=new jsPDF({orientation:landscape?'landscape':'portrait',unit:'mm',format:'a4'});const pageWidth=landscape?297:210,pageHeight=landscape?210:297,margin=10,imgWidth=pageWidth-margin*2,imgHeight=canvas.height*imgWidth/canvas.width,availableHeight=pageHeight-margin*2,imageData=canvas.toDataURL('image/png');if(fitSinglePage){const scale=Math.min(1,availableHeight/imgHeight),drawWidth=imgWidth*scale,drawHeight=imgHeight*scale,left=(pageWidth-drawWidth)/2,top=(pageHeight-drawHeight)/2;pdf.addImage(imageData,'PNG',left,top,drawWidth,drawHeight,'','FAST');}else{let heightLeft=imgHeight,position=margin;pdf.addImage(imageData,'PNG',margin,position,imgWidth,imgHeight,'','FAST');heightLeft-=availableHeight;while(heightLeft>0){position=heightLeft-imgHeight+margin;pdf.addPage();pdf.addImage(imageData,'PNG',margin,position,imgWidth,imgHeight,'','FAST');heightLeft-=availableHeight;}}const pdfData=pdf.output('datauristring');const nativeSaved=await capacitor.saveGeneratedFile(filename,pdfData);if(!nativeSaved&&download)pdf.save(filename);notify(nativeSaved?'تم تنزيل ملف PDF وحفظه في مجلد المستندات.':'تم تنزيل ملف PDF.','success');return {filename,pdfData,nativeSaved};}catch(error){console.error(error);notify('تعذر إنشاء ملف PDF.','error');throw error;}finally{area.innerHTML='';}}
        async function exportLessonPdf'''

pattern = r'async function renderPdf\(inner,title,filename,landscape=false,download=true\)\{.*?\n        async function exportLessonPdf'
html, count = re.subn(pattern, replacement, html, flags=re.DOTALL)
if count != 1:
    raise SystemExit(f'Expected one renderPdf replacement, got {count}')
old = "return await renderPdf(content,'مخطط الجلوس',`مخطط-الجلوس-${suffix}.pdf`,true,testOptions?.download!==false)"
new = "return await renderPdf(content,'مخطط الجلوس',`مخطط-الجلوس-${suffix}.pdf`,true,testOptions?.download!==false,true)"
if old not in html:
    raise SystemExit('Seating export call was not found')
html = html.replace(old, new, 1)
target.write_text(html)
print('{"status":"SEATING_PDF_SINGLE_PAGE_FIX_APPLIED"}')
