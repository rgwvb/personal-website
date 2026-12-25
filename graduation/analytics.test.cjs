const assert=require('node:assert/strict');const {summarize,numberGrade,points}=require('./analytics.js');
const courses=[
 {t:0,u:3,s:2,grade:'90'},{t:0,u:2,s:3,grade:'0'},{t:1,u:3,s:2,grade:'70'},
 {t:1,u:2,s:3,grade:'59.5'},{t:2,u:2,s:2,grade:'通過'},{t:2,u:3,s:2,grade:''},
 {t:2,u:2,s:1,mid:'95',grade:'--'},{t:3,u:3,s:4,grade:'100'},
 {t:3,u:0,s:2,grade:'100'},{t:4,u:2,s:0,grade:'100'},{t:4,u:1,s:2,grade:'105'}
];
let s=summarize(courses);assert.equal(s.all.credits,10);assert.equal(s.all.count,4);assert.equal(s.all.failed,2);assert.equal(s.all.failedCredits,4);assert.equal(s.all.missing,2);assert.equal(s.all.qualitative,1);assert.equal(s.all.average,59.9);assert.equal(s.all.gpa,2.3);assert.equal(s.terms[0].average,54);assert.equal(s.terms[1].average,65.8);assert.equal(s.terms[2].average,null);assert.equal(summarize([]).all.gpa,null);
assert.deepEqual([0,49.9,50,59.9,60,69.9,70,79.9,80,100].map(points),[0,0,1,1,2,2,3,3,4,4]);assert.equal(numberGrade('０'),0);assert.equal(numberGrade('--'),null);assert.equal(numberGrade(''),null);assert.equal(numberGrade('Infinity'),null);assert.equal(numberGrade('100.1'),null);assert.equal(numberGrade('99.5'),99.5);
console.log('PASS: credit weighting, zero/fail grades, grade boundaries, missing and qualitative grades, eight-term summaries');
