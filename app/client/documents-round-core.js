(function(root,factory){const api=factory();if(typeof module!=='undefined'&&module.exports)module.exports=api;if(root)root.TeacherAssistantDocumentsRound=api;})(typeof window!=='undefined'?window:globalThis,function(){'use strict';
const text=v=>String(v??'').trim();
function monthlyRows(lessons,progressions,month,groupId){
 const recorded=(Array.isArray(lessons)?lessons:[]).filter(l=>(!month||text(l.dateISO).startsWith(month))&&(!groupId||String(l.groupId)===String(groupId))).sort((a,b)=>text(a.dateISO).localeCompare(text(b.dateISO))).map(l=>({date:text(l.dateISO),groupId:l.groupId,domain:text(l.domain),unit:text(l.unit),lesson:text(l.topic||l.title),notes:text(l.notes),source:'مسجل'}));
 if(recorded.length)return recorded;
 const planned=[];for(const p of (Array.isArray(progressions)?progressions:[])){for(const u of (p.units||[])){for(const l of (u.lessons||[])){planned.push({date:'',groupId:groupId||'',domain:text(l.domain||u.domain),unit:text(l.unit||u.title),lesson:text(l.title||l.topic),notes:'مخطط من التدرج',source:'مخطط'});if(planned.length>=24)return planned;}}}
 return planned;
}
function normalizeTrainingLog(value){return (Array.isArray(value)?value:[]).filter(x=>x&&text(x.title||x.content)).map((x,i)=>({id:x.id||`training-${i}-${text(x.dateISO)}`,dateISO:text(x.dateISO),type:text(x.type)||'دورة تكوينية',title:text(x.title),content:text(x.content)})).sort((a,b)=>b.dateISO.localeCompare(a.dateISO));}
function addTrainingEntry(log,entry){const item={id:`training-${Date.now()}`,dateISO:text(entry?.dateISO),type:text(entry?.type)||'دورة تكوينية',title:text(entry?.title),content:text(entry?.content)};if(!item.dateISO||!item.title)return normalizeTrainingLog(log);return normalizeTrainingLog([item,...normalizeTrainingLog(log)]);}
return{monthlyRows,normalizeTrainingLog,addTrainingEntry};});
