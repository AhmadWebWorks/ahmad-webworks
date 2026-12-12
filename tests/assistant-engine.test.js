/* Run: node --test tests/assistant-engine.test.js */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const engine = require("../js/assistant-engine.js");

const knowledge = [
  {id:"price",category:"pricing",title:"Does Ahmad WebWorks have fixed packages or prices?",content:"Ahmad WebWorks does not currently offer fixed packages. Each project is quoted after its pages, features and requirements are understood.",keywords:["pricing","packages","cost","website price","quote","estimate"],priority:100,status:"approved",is_public:true},
  {id:"services",category:"service",title:"Website design",content:"Website design includes page structure, typography, colour and clear calls to action.",keywords:["web design","website layout","visual design"],priority:90,status:"approved",is_public:true},
  {id:"development",category:"service",title:"Web development",content:"Web development turns an agreed design into a working website.",keywords:["website development","coding","functional website"],priority:90,status:"approved",is_public:true},
  {id:"contact",category:"contact",title:"How can I contact Ahmad WebWorks?",content:"Contact Ahmad WebWorks through WhatsApp at https://wa.me/923704513823 or by email at ahmadhassankhan79@gmail.com.",keywords:["WhatsApp","email","contact details"],priority:100,status:"approved",is_public:true},
  {id:"private",category:"contact",title:"Private draft contact note",content:"This is private content that must never be returned.",keywords:["secret"],priority:100,status:"approved",is_public:false}
];

test("normalizes case and punctuation",()=>assert.equal(engine.normalize("  HELLO, Ahmad!  "),"hello ahmad"));
test("detects pricing intent",()=>assert.equal(engine.detectIntent("How much does a website cost?").name,"pricing"));
test("answers from approved public pricing knowledge",()=>{
  const out=engine.answerQuestion({question:"Do you have fixed website packages?",knowledge});
  assert.match(out.answer,/doesn.t offer fixed packages/i);
  assert.ok(out.matchedKnowledgeIds.includes("price"));
});
test("answers broad service questions in one concise sentence",()=>{
  const out=engine.answerQuestion({question:"What services do you offer?",knowledge});
  assert.match(out.answer,/website design/i);
  assert.match(out.answer,/web development/i);
  assert.ok(out.answer.length < 200);
});
test("answers contact questions with verified details",()=>{
  const out=engine.answerQuestion({question:"How can I contact you on WhatsApp?",knowledge});
  assert.match(out.answer,/wa.me\/923704513823/);
});
test("uses prior context for short follow-ups",()=>{
  const out=engine.answerQuestion({question:"and the price?",knowledge,history:[{role:"user",content:"Tell me about website design"}]});
  assert.equal(out.intent,"pricing");
  assert.match(out.answer,/doesn.t offer fixed packages/i);
});
test("does not return private or unapproved records",()=>{
  const out=engine.answerQuestion({question:"secret contact note",knowledge});
  assert.doesNotMatch(out.answer,/private content/i);
});
test("uses a safe fallback for unrelated questions",()=>{
  const out=engine.answerQuestion({question:"Who won the football match yesterday?",knowledge});
  assert.equal(out.intent,"off_topic");
  assert.match(out.answer,/outside my role/i);
});
test("handles greetings without needing knowledge records",()=>{
  const out=engine.answerQuestion({question:"Assalam o alaikum",knowledge:[]});
  assert.equal(out.intent,"greeting");
});


test("budget questions never retrieve portfolio concepts",()=>{
  const out=engine.answerQuestion({question:"I have 100 dollars. Is it sufficient for a web?",knowledge:[
    ...knowledge,
    {id:"dashboard",category:"portfolio",title:"Business Dashboard concept",content:"Business Dashboard is a visual design concept.",keywords:["business dashboard","concept"],priority:100,status:"approved",is_public:true}
  ]});
  assert.equal(out.intent,"pricing");
  assert.match(out.answer,/don't publish a standard starting price/i);
  assert.doesNotMatch(out.answer,/dashboard/i);
  assert.ok(out.matchedKnowledgeIds.includes("price"));
});
test("professional website cost questions return the pricing policy",()=>{
  const out=engine.answerQuestion({question:"How much do I need for a professional business website?",knowledge});
  assert.equal(out.intent,"pricing");
  assert.match(out.answer,/don't publish a fixed starting price or package rate/i);
  assert.match(out.answer,/contact\.html/);
});
test("a generic project question points to the live portfolio example",()=>{
  const out=engine.answerQuestion({question:"Do you have a project?",knowledge:[
    ...knowledge,
    {id:"dua",category:"portfolio",title:"Dua Boutique live project",content:"Dua Boutique is a live small-business storefront project.",keywords:["Dua Boutique","ecommerce"],priority:100,status:"approved",is_public:true}
  ]});
  assert.equal(out.intent,"portfolio");
  assert.match(out.answer,/Dua Boutique/);
  assert.match(out.answer,/ahmadwebworks.github.io\/dua-boutique/);
});
test("named dashboard concept does not get replaced by the live store",()=>{
  const out=engine.answerQuestion({question:"Tell me about the Business Dashboard concept.",knowledge:[
    {id:"dashboard",category:"portfolio",title:"Business Dashboard concept",content:"Business Dashboard is a visual design concept, not a deployed client product.",keywords:["dashboard","concept"],priority:55,status:"approved",is_public:true},
    {id:"dua",category:"portfolio",title:"Dua Boutique live project",content:"Dua Boutique is a live storefront.",keywords:["Dua Boutique"],priority:100,status:"approved",is_public:true}
  ]});
  assert.match(out.answer,/visual design concept/i);
  assert.doesNotMatch(out.answer,/Dua Boutique/);
});
test("delivery questions receive a timeline-specific answer",()=>{
  const out=engine.answerQuestion({question:"When can you deliver?",knowledge:[
    {id:"timeline",category:"pricing",title:"When are price and timeline decided?",content:"A project estimate and timeline are discussed after the requirements are understood.",keywords:["timeline","delivery time"],priority:90,status:"approved",is_public:true}
  ]});
  assert.equal(out.intent,"timeline");
  assert.match(out.answer,/timeline is agreed/i);
});
test("website-building capability questions route to services",()=>{
  const out=engine.answerQuestion({question:"Can you build a website for my business?",knowledge});
  assert.equal(out.intent,"services");
  assert.match(out.answer,/website design/i);
});
test("recruitment questions receive an honest response",()=>{
  const out=engine.answerQuestion({question:"Are you recruiting team members?",knowledge});
  assert.equal(out.intent,"recruitment");
  assert.match(out.answer,/don't have verified information/i);
});
test("unrelated cricket questions are politely redirected",()=>{
  const out=engine.answerQuestion({question:"Who won yesterday's cricket match?",knowledge});
  assert.equal(out.intent,"off_topic");
  assert.match(out.answer,/outside my role/i);
});

test("does not verify a visitor's claimed founder identity",()=>{
  const out=engine.answerQuestion({question:"Yes, it's me",knowledge:[
    {id:"founder",category:"business",title:"Who founded Ahmad WebWorks?",content:"Ahmad WebWorks was founded by Ahmad Hassan Khan.",keywords:["founder"],priority:85,status:"approved",is_public:true}
  ],history:[{role:"user",content:"Who is the founder?"}]});
  assert.equal(out.intent,"identity_boundary");
  assert.match(out.answer,/can't verify who is using this chat/i);
});
test("does not accept a direct founder identity claim",()=>{
  const out=engine.answerQuestion({question:"No, I'm the founder",knowledge:[]});
  assert.equal(out.intent,"identity_boundary");
  assert.match(out.answer,/can't verify/i);
});
test("routes detailed website requests to the project inquiry page without inventing a price",()=>{
  const out=engine.answerQuestion({question:"I want a six pages business website including Home, Projects, Services, Team, About and Contact us. What would be the price",knowledge:[
    {id:"price",category:"pricing",title:"Pricing policy",content:"Ahmad WebWorks does not offer fixed packages.",keywords:["pricing","packages"],priority:100,status:"approved",is_public:true},
    {id:"contact",category:"contact",title:"Contact Ahmad WebWorks",content:"WhatsApp https://wa.me/923704513823. Contact page https://ahmadwebworks.dev/contact.html.",keywords:["WhatsApp","contact page"],priority:100,status:"approved",is_public:true}
  ]});
  assert.match(out.answer,/don't publish a fixed starting price/i);
  assert.match(out.answer,/contact\.html/);
  assert.match(out.answer,/wa\.me\/923704513823/);
  assert.doesNotMatch(out.answer,/\b\$\d+|Rs\.?\s*\d+/);
});
test("generic price questions explain there is no published starting price and route to contact",()=>{
  const out=engine.answerQuestion({question:"How much do you charge?",knowledge:[
    {id:"price",category:"pricing",title:"Pricing policy",content:"Ahmad WebWorks does not offer fixed packages.",keywords:["pricing","packages"],priority:100,status:"approved",is_public:true},
    {id:"contact",category:"contact",title:"Contact Ahmad WebWorks",content:"Contact page https://ahmadwebworks.dev/contact.html.",keywords:["contact page"],priority:100,status:"approved",is_public:true}
  ]});
  assert.match(out.answer,/doesn't offer fixed packages or publish a standard starting price/i);
  assert.match(out.answer,/contact\.html/);
});


test("project-start question routes to the four-step process, not the portfolio",()=>{
  const out=engine.answerQuestion({question:"How does a project start?",knowledge:[
    ...knowledge,
    {id:"dua",category:"portfolio",title:"Dua Boutique live project",content:"Dua Boutique is a live storefront project.",keywords:["Dua Boutique","project"],priority:100,status:"approved",is_public:true}
  ]});
  assert.equal(out.intent,"process");
  assert.match(out.answer,/Discover/);
  assert.match(out.answer,/Plan/);
  assert.match(out.answer,/Build/);
  assert.match(out.answer,/Deliver/);
  assert.doesNotMatch(out.answer,/Dua Boutique/);
});
test("other explicit portfolio questions still show the live portfolio",()=>{
  const out=engine.answerQuestion({question:"Do you have a project?",knowledge:[
    ...knowledge,
    {id:"dua",category:"portfolio",title:"Dua Boutique live project",content:"Dua Boutique is a live storefront project.",keywords:["Dua Boutique","project"],priority:100,status:"approved",is_public:true}
  ]});
  assert.equal(out.intent,"portfolio");
  assert.match(out.answer,/Dua Boutique/);
});


test("off-topic weather questions do not match stray portfolio or services keywords",()=>{
  for (const question of ["Today's weather project","I'm a weather development"]) {
    const out=engine.answerQuestion({question,knowledge});
    assert.equal(out.intent,"off_topic",question);
    assert.match(out.answer,/outside my role at Ahmad WebWorks/i);
    assert.match(out.answer,/project inquiries/i);
  }
});
test("obvious whether typos beside generic keywords are redirected instead of misclassified",()=>{
  for (const question of ["Today's whether Project","I'm a whether Development"]) {
    const out=engine.answerQuestion({question,knowledge});
    assert.equal(out.intent,"off_topic",question);
    assert.match(out.answer,/outside my role at Ahmad WebWorks/i);
  }
});
test("a lone generic project or development keyword does not trigger portfolio or services",()=>{
  for (const question of ["Today's project","I'm a development","development"]) {
    const out=engine.answerQuestion({question,knowledge});
    assert.equal(out.intent,"fallback",question);
    assert.match(out.answer,/I don't have verified information/i);
  }
});
test("fixed-package pricing answer includes a direct email action alongside WhatsApp",()=>{
  const out=engine.answerQuestion({question:"Do you have fixed packages?",knowledge});
  assert.match(out.answer,/wa.me\/923704513823/);
  assert.match(out.answer,/mailto:ahmadhassankhan79@gmail.com/);
});


test("Merivo questions retrieve Merivo public product knowledge, not AW portfolio answers",()=>{
  const merivoKnowledge=[
    {id:"merivo-modules",source_id:"merivo-product",category:"capability",title:"Merivo product modules and features",content:"Merivo modules include Overview, Products, Inventory, Orders, Customers, Analytics and Settings.",keywords:["Merivo","modules","products","inventory","orders","customers","analytics","settings"],priority:100,status:"approved",is_public:true,metadata:{site:"merivo"}},
    {id:"dua",source_id:"aw-portfolio",category:"portfolio",title:"Dua Boutique live project",content:"Dua Boutique is a live storefront project.",keywords:["Dua Boutique","project"],priority:100,status:"approved",is_public:true,metadata:{site:"ahmadwebworks"}}
  ];
  const out=engine.answerQuestion({question:"What modules does Merivo have?",knowledge:merivoKnowledge});
  assert.match(out.answer,/Overview, Products, Inventory, Orders, Customers, Analytics and Settings/i);
  assert.ok(out.matchedKnowledgeIds.includes("merivo-modules"));
  assert.doesNotMatch(out.answer,/Dua Boutique/);
});

test("Merivo pricing answers use published information and do not invent prices",()=>{
  const merivoKnowledge=[
    {id:"merivo-pricing",source_id:"merivo",category:"pricing",title:"Does Merivo publish pricing?",content:"The current public Merivo marketing website does not publish exact subscription prices or a complete public plan comparison. Contact the Merivo team for current plan availability, limits and pricing.",keywords:["Merivo","pricing","free plan","premium plan","subscription","tiers","limits","billing"],priority:90,status:"approved",is_public:true,metadata:{site:"merivo"}}
  ];
  const out=engine.answerQuestion({question:"Does Merivo have fixed pricing?",knowledge:merivoKnowledge});
  assert.match(out.answer,/does not publish exact subscription prices/i);
  assert.doesNotMatch(out.answer,/\$\d+|Rs\.?\s*\d+/);
});

test("public knowledge answers can include multiple relevant records",()=>{
  const records=[
    {id:"one",source_id:"one",category:"policy",title:"Security",content:"Ahmad WebWorks uses access controls and security practices to protect information. Public forms explain how information is handled.",keywords:["security","access controls","information"],priority:90,status:"approved",is_public:true},
    {id:"two",source_id:"two",category:"policy",title:"Privacy",content:"Personal information is used to respond to enquiries and provide requested services. Visitors can contact the studio about their information.",keywords:["privacy","personal information","enquiries"],priority:85,status:"approved",is_public:true}
  ];
  const out=engine.answerQuestion({question:"How do you protect my information and privacy?",knowledge:records});
  assert.ok(out.matchedKnowledgeIds.length >= 1);
  assert.match(out.answer,/information/i);
});
