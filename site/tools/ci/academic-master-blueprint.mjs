import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { trustedExecutable } from './trusted-executables.mjs';
export function buildBlueprint({sa,mc,sup,eo,g,crosswalk,practical,services,examCore,progress,inputs,revision}){
 const assert=(x,msg)=>{if(!x)throw Error(msg)};
 const unique=(rows,key)=>assert(rows.every(x=>typeof x[key]==="string"&&x[key].length)&&new Set(rows.map(x=>x[key])).size===rows.length,"invalid or duplicate "+key);
 const countBy=(xs,k)=>xs.reduce((a,x)=>(a[x[k]]=(a[x[k]]||0)+1,a),{});
 unique(sa.items,"id");unique(sup,"id");unique(eo,"id");unique(practical,"id");unique(services.entries,"id");
 const chapters=new Map(sa.items.map(x=>[`${x.courseId}-${String(x.chapter).padStart(2,"0")}`,x.id]));
 assert(chapters.size===sa.items.length,"duplicate chapter");
 assert(Object.keys(mc).length===sa.items.length&&Object.keys(mc).every(id=>sa.items.some(x=>x.id===id)),"MCQ bank references mismatch");
 const outcomes=[];
 for(const line of crosswalk.split("\n")){
   const m=line.match(/^\|\s*((?:ΣΤ|[Α-Ω])[0-9]{2})\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*([ΣΜΠΚ])\s*\|/u);
   if(!m)continue;
   const ids=[...new Set([...m[3].matchAll(/\[(\d{2}-\d{2})\]\(/g)].map(x=>x[1]))].map(k=>{assert(chapters.has(k),"unknown crosswalk chapter "+k);return chapters.get(k)});
   assert(ids.length>0,"empty outcome relation");
   outcomes.push({id:"saek-A-"+m[1],canonicalOutcomeId:m[1],chapterIds:ids,existingStatus:m[4],coverage:"mapped-not-verified",source:{path:"site/docs/saek-semester-a-outcome-crosswalk-2026-11-02.md",row:m[1]}});
 }
 unique(outcomes,"id");
 assert(outcomes.length===52,"unexpected outcome count "+outcomes.length);
 const mapped=new Set(outcomes.flatMap(x=>x.chapterIds));
 assert(mapped.size===71&&sa.items.filter(x=>x.semester==="Α").every(x=>mapped.has(x.id)),"semester A coverage mismatch");
 const byChapter=new Map();for(const o of outcomes)for(const id of o.chapterIds){if(!byChapter.has(id))byChapter.set(id,[]);byChapter.get(id).push(o.id);}
 const lessons=g.levels.flatMap(l=>l.lessons.map(z=>({id:z.id,level:l.key,formativeItemIds:z.quiz.map(q=>q.id),skillsCount:z.skills.length,osceStationPresent:!!z.osce,criticalCriteriaCount:z.osce?.critical?.length??0,skillsAndOsceEvidence:"design-only"})));
 unique(lessons,"id");assert(lessons.length===34,"unexpected lesson count");
 const lessonIds=new Set(lessons.map(x=>x.id));
 const assessments=g.guide.assessmentBlueprint.assessments.map(a=>{
   const exam=g.exams.find(e=>e.key===a.examKey);assert(exam,"missing exam "+a.examKey);
   assert(a.lessonIds.every(id=>lessonIds.has(id))&&Object.keys(a.plannedItemsPerLesson).every(id=>a.lessonIds.includes(id)),"invalid planned lesson");
   const planned=Object.values(a.plannedItemsPerLesson).reduce((x,y)=>x+y,0)+(a.integrativeItems??0);
   assert(planned===a.itemCount&&exam.questions.length===a.itemCount,"exam count mismatch "+a.examKey);
   return {id:a.examKey,plannedLessonIds:a.lessonIds,plannedItemsPerLesson:a.plannedItemsPerLesson,integrativeItems:a.integrativeItems??0,actualItemIds:exam.questions.map(q=>q.id),itemCount:a.itemCount,itemLevelAlignment:"unverified; do not infer lesson assignment from order or planned allocation"};
 });
 const internationalItems=[...lessons.flatMap(x=>x.formativeItemIds),...assessments.flatMap(x=>x.actualItemIds)];
 assert(internationalItems.every(x=>typeof x==="string"&&x.length)&&new Set(internationalItems).size===internationalItems.length,"duplicate or missing international item");
 assert(internationalItems.length===494,"global progress total mismatch");
 assert(/GS_TOTAL\s*=\s*494/.test(progress),"progress constant mismatch");
 assert(examCore.includes("groups:{A:3,B:7}")&&examCore.includes("minutes:180,count:10,pass:10"),"exam rule changed; re-review");
 return {schema:1,revision,scope:"Non-runtime federated blueprint index; references canonical data without duplicating questions, lesson bodies, progress, or examination rules. Mapping is not proof of educational or practical competency.",inputs,tracks:{
   saek:{semesterCounts:countBy(sa.items,"semester"),courseCount:new Set(sa.items.map(x=>x.courseId)).size,records:sa.items.map(x=>({id:x.id,semester:x.semester,courseId:x.courseId,chapter:x.chapter,canonicalRoute:x.href,outcomeIds:byChapter.get(x.id)??[],outcomeMapping:x.semester==="Α"?"existing-candidate-mapping":"pending-official-crosswalk",formativeSelfCheckId:x.id,distractorCount:mc[x.id].length})),outcomes,unmappedSemesters:["Β","Γ","Δ"],supplementaryExerciseIds:sup.map(x=>x.id),practicalRubric:{path:"site/docs/saek-a-semester-lab-observation-rubric.md",status:"draft-supervised-only"},assessment:{source:"site/tools/exam-sim/core.mjs",minutes:180,simulatedTopicCount:10,pass:10,gradeScale:"1–20"},depth:"introductory, progressive by semester; no word floor"},
   eoppep:{groupCounts:countBy(eo,"group"),records:eo.map(x=>({id:x.id,group:x.group,officialNumber:x.number,officialPage:x.page,answerStatus:x.answerStatus})),practicalStationIds:practical.map(x=>x.id),assessment:{source:"site/tools/exam-sim/core.mjs",minutes:180,simulatedTopicCount:10,simulatedGroups:{A:3,B:7},pass:10,gradeScale:"1–20",officialNumberOfTopics:"not asserted"}},
   international:{levels:g.levels.map(l=>({id:l.key,lessonIds:l.lessons.map(z=>z.id)})),lessons,assessments,universityStructureIds:g.guide.universityStructures.map(x=>x.id),actualQuestionCount:internationalItems.length},
   shared:{activeServices:services.entries.filter(x=>x.status!=="retired").map(x=>({id:x.id,owner:x.owner,status:x.status})),retiredExcluded:services.entries.filter(x=>x.status==="retired").map(x=>x.id),progressAdapters:"site/services/learning-model/sections.mjs",clinicalPerformance:"not inferred from digital practice"}},releaseAuthorized:false};
}

// Read-only generator; output is stdout, never changes checkout.
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const root=resolve(fileURLToPath(new URL('../../../',import.meta.url)));
 const paths=["site/content/saek/exam-bank.json","site/content/saek/exam-mcq.json","site/content/saek/supplementary-exercises.json","site/official_questions.json","site/global-standard/global-standard.json","site/docs/saek-semester-a-outcome-crosswalk-2026-11-02.md","site/tools/exam-sim/practical.json","site/tools/exam-sim/core.mjs","site/services/registry.json","site/services/learning-model/sections.mjs"];
 const git=(...args)=>execFileSync(trustedExecutable('git'),args,{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024}).trim();
 if(git('status','--porcelain','--untracked-files=all'))throw Error('Use a clean checkout');
 const c=paths.map(p=>readFileSync(resolve(root,p),'utf8'));
 const [sa,mc,sup,eo,g]=c.slice(0,5).map(JSON.parse);
 const data=buildBlueprint({sa,mc,sup,eo,g,crosswalk:c[5],practical:JSON.parse(c[6]),examCore:c[7],services:JSON.parse(c[8]),progress:c[9],inputs:paths.map(path=>({path,gitBlobSha:git('rev-parse','HEAD:'+path)})),revision:git('rev-parse','HEAD')});
 console.log(JSON.stringify(data,null,2));
}
