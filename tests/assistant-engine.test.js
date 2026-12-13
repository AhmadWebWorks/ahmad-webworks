/* Run: node --test tests/assistant-engine.test.js */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const engine = require("../js/assistant-engine.js");

const knowledge = [
  {id:"price",source_id:"aw-price",category:"pricing",title:"Does Ahmad WebWorks have fixed packages or prices?",content:"Ahmad WebWorks does not offer fixed packages or publish a standard starting price. Each project is quoted after its requirements are understood; request a quote at https://ahmadwebworks.dev/contact.html or WhatsApp https://wa.me/923704513823.",keywords:["pricing","packages","cost","website price","quote","estimate","charge","how much"],priority:100,status:"approved",is_public:true,metadata:{site:"ahmadwebworks"}},
  {id:"design",source_id:"aw-services",category:"service",title:"Website design",content:"Website design includes page structure, typography, colour and clear calls to action.",keywords:["web design","website layout","visual design","services"],priority:90,status:"approved",is_public:true,metadata:{site:"ahmadwebworks"}},
  {id:"development",source_id:"aw-services-2",category:"service",title:"Web development",content:"Web development turns an agreed design into a working website.",keywords:["website development","coding","functional website","services"],priority:90,status:"approved",is_public:true,metadata:{site:"ahmadwebworks"}},
  {id:"contact",source_id:"aw-contact",category:"contact",title:"How can I contact Ahmad WebWorks?",content:"Contact Ahmad WebWorks through WhatsApp at https://wa.me/923704513823 or by email at ahmadhassankhan79@gmail.com. The official contact page is https://ahmadwebworks.dev/contact.html.",keywords:["WhatsApp","email","contact details"],priority:100,status:"approved",is_public:true,metadata:{site:"ahmadwebworks"}},
  {id:"privacy",source_id:"aw-privacy",category:"policy",title:"Ahmad WebWorks privacy and security notice",content:"Ahmad WebWorks uses access controls and server-side processing to help protect information. No website or online storage system can guarantee absolute security. Project inquiry information is processed using Supabase and notifications may be delivered using Brevo.",keywords:["privacy","security","data protection","personal information","access controls"],priority:100,status:"approved",is_public:true,metadata:{site:"ahmadwebworks"}},
  {id:"merivo-overview",source_id:"merivo-main",slug:"merivo-overview",category:"business",title:"What is Merivo?",content:"Merivo is a business operations workspace for managing products, inventory, orders, customers and performance insights from one connected interface. It is currently in early development and the public demo uses sample data.",keywords:["Merivo","business operations","products","inventory","orders","customers"],priority:100,status:"approved",is_public:true,metadata:{site:"merivo"}},
  {id:"merivo-modules",source_id:"merivo-features",category:"capability",title:"Merivo product modules and features",content:"Merivo modules include Overview, Products, Inventory, Orders, Customers, Analytics and Settings. The product catalog organises SKUs with categories, pricing, costs and status.",keywords:["Merivo","modules","products","inventory","orders","customers","analytics","settings"],priority:100,status:"approved",is_public:true,metadata:{site:"merivo"}},
  {id:"merivo-inventory",source_id:"merivo-features",category:"capability",title:"Merivo inventory control",content:"Merivo inventory provides per-product reorder levels and low-stock indicators. Users can add, remove or set stock with a recorded reason, and a movement log explains stock changes.",keywords:["Merivo","inventory","stock","reorder level","low stock","movement log"],priority:95,status:"approved",is_public:true,metadata:{site:"merivo"}},
  {id:"merivo-analytics",source_id:"merivo-features",category:"capability",title:"Merivo analytics and reporting",content:"Merivo analytics presents revenue, orders and estimated gross-profit trends across 7 days, 30 days, 6 months or 12 months.",keywords:["Merivo","analytics","revenue","gross profit","margin"],priority:95,status:"approved",is_public:true,metadata:{site:"merivo"}},
  {id:"merivo-pricing",source_id:"merivo-main",category:"pricing",title:"Does Merivo publish pricing?",content:"The current public Merivo marketing website does not publish exact subscription prices or a complete public plan comparison. Contact the Merivo team for current plan availability, limits and pricing.",keywords:["Merivo","pricing","free plan","premium plan","subscription","tiers","limits","billing"],priority:90,status:"approved",is_public:true,metadata:{site:"merivo"}},
  {id:"merivo-relation",source_id:"merivo-main",slug:"merivo-aw-relationship",category:"business",title:"How Merivo relates to Ahmad WebWorks",content:"Merivo is a live product developed by Ahmad WebWorks. It has its own public product website and web application.",keywords:["Merivo","Ahmad WebWorks","part of Ahmad WebWorks","developed by Ahmad WebWorks","live product"],priority:100,status:"approved",is_public:true,metadata:{site:"merivo"}},
  {id:"join-team",source_id:"aw-join",category:"faq",title:"Join Our Team",content:"The public Join Our Team page invites interested people to share their professional details and portfolio. It does not list specific current vacancies.",keywords:["join team","career","recruitment","portfolio"],priority:85,status:"approved",is_public:true,metadata:{site:"ahmadwebworks"}},
  {id:"private",source_id:"aw-private",category:"contact",title:"Private draft contact note",content:"This is private content that must never be returned.",keywords:["secret"],priority:100,status:"approved",is_public:false,metadata:{site:"ahmadwebworks"}},
  {id:"merivo-account-onboarding",source_id:"merivo-main",category:"process",title:"How to create a Merivo account and workspace",content:"To create a Merivo account, open https://merivo-pw21.vercel.app/get-started and provide your full name, business name, email address and a password of at least 8 characters. Merivo requires email verification: a confirmation link is sent to the supplied email address, and the user must open it to verify the address and activate the workspace.",keywords:["Merivo","sign up","signup","create account","create workspace","email verification","verify email","confirm email","password"],priority:100,status:"approved",is_public:true,metadata:{site:"merivo"}},
  {id:"merivo-signin-invitations",source_id:"merivo-main",category:"process",title:"How Merivo sign-in, invitations and password recovery work",content:"Existing Merivo users sign in with their email address and password. Invited users can sign in and accept their workspace invitation; if an invitation has expired or was already accepted, they should ask the workspace owner to send a new one. The sign-in page includes a Forgot password link for password recovery.",keywords:["Merivo","sign in","login","invitation","invitations","accept invitation","forgot password","reset password"],priority:95,status:"approved",is_public:true,metadata:{site:"merivo"}},
  {id:"merivo-currency-timezones",source_id:"merivo-demo",category:"capability",title:"Merivo currency and timezone options",content:"The public Merivo demo's currency selector includes 45 codes: USD, EUR, GBP, PKR, CAD, AUD, NZD, JPY, CNY, HKD, SGD, INR, BDT, LKR, AED, SAR, QAR, KWD, BHD, OMR, CHF, SEK, NOK, DKK, PLN, CZK, HUF, RON, TRY, RUB, BRL, MXN, ARS, CLP, ZAR, NGN, KES, EGP, THB, MYR, IDR, PHP, KRW, VND and ILS. The public demo timezone selector currently lists seven choices: America/New_York, America/Chicago, America/Los_Angeles, Europe/London, Europe/Berlin, Asia/Singapore and Australia/Sydney. Currency changes the display format only; the demo does not convert monetary amounts.",keywords:["Merivo","currency","currencies","currency codes","timezone","time zones","45 currencies","7 timezones"],priority:100,status:"approved",is_public:true,metadata:{site:"merivo"}},
  {id:"merivo-notifications",source_id:"merivo-demo",category:"policy",title:"Are Merivo demo email notifications real?",content:"In the public Merivo demo, order notifications, low-stock alerts and the weekly digest are simulated preference toggles. The demo explicitly states that no emails are sent. The public marketing website does not document production notification delivery.",keywords:["Merivo","notifications","email notifications","email alerts","low stock alerts","weekly digest","no emails sent","simulated"],priority:100,status:"approved",is_public:true,metadata:{site:"merivo"}},
  {id:"merivo-bulk-orders",source_id:"merivo-demo",category:"capability",title:"Can Merivo bulk update orders?",content:"The public Merivo Orders module supports selecting multiple orders and applying a bulk status change. Eligible orders can be marked processing, shipped or delivered. Cancelled orders cannot be bulk-updated.",keywords:["Merivo","bulk orders","bulk update","update multiple orders","select orders","processing","shipped","delivered","cancelled"],priority:95,status:"approved",is_public:true,metadata:{site:"merivo"}}
];

test("normalizes case and punctuation",()=>assert.equal(engine.normalize("  HELLO, Ahmad!  "),"hello ahmad"));
test("detects pricing and security intents",()=>{
  assert.equal(engine.detectIntent("How much does a website cost?").name,"pricing");
  assert.equal(engine.detectIntent("What security measures do you use?").name,"privacy");
});
test("answers pricing from approved public knowledge without inventing prices",()=>{
  const out=engine.answerQuestion({question:"Do you have fixed website packages?",knowledge});
  assert.match(out.answer,/does not currently offer fixed packages/i);
  assert.match(out.answer,/contact\.html/);
  assert.ok(out.matchedKnowledgeIds.includes("price"));
  assert.doesNotMatch(out.answer,/\$\d+|Rs\.?\s*\d+/);
});
test("retrieves more than one relevant service record for broad questions",()=>{
  const out=engine.answerQuestion({question:"What services do you provide?",knowledge});
  assert.match(out.answer,/website design/i);
  assert.match(out.answer,/web development/i);
  assert.ok(out.matchedKnowledgeIds.includes("design"));
  assert.ok(out.matchedKnowledgeIds.includes("development"));
});
test("answers AW contact questions without mixing in Merivo contact details",()=>{
  const out=engine.answerQuestion({question:"How can I contact you?",knowledge});
  assert.match(out.answer,/wa\.me\/923704513823/);
  assert.match(out.answer,/ahmadhassankhan79@gmail\.com/);
  assert.doesNotMatch(out.answer,/Merivo team/);
});
test("answers security questions from the public privacy notice",()=>{
  const out=engine.answerQuestion({question:"What security measures does Ahmad WebWorks use?",knowledge});
  assert.match(out.answer,/access controls/i);
  assert.match(out.answer,/server-side processing/i);
  assert.ok(out.matchedKnowledgeIds.includes("privacy"));
});
test("Merivo questions retrieve Merivo public product knowledge, not AW portfolio answers",()=>{
  const out=engine.answerQuestion({question:"What modules does Merivo have?",knowledge});
  assert.match(out.answer,/Overview, Products, Inventory, Orders, Customers, Analytics and Settings/i);
  assert.ok(out.matchedKnowledgeIds.includes("merivo-modules"));
  assert.doesNotMatch(out.answer,/Dua Boutique/);
});
test("Merivo inventory questions retrieve the inventory feature details",()=>{
  const out=engine.answerQuestion({question:"How does Merivo inventory work?",knowledge});
  assert.match(out.answer,/reorder levels and low-stock indicators/i);
  assert.match(out.answer,/movement log/i);
  assert.ok(out.matchedKnowledgeIds.includes("merivo-inventory"));
});
test("Merivo pricing answers describe the current Free and Premium plans",()=>{
  const out=engine.answerQuestion({question:"Does Merivo have fixed pricing?",knowledge});
  assert.match(out.answer,/Free at \\$0\\/month/i);
  assert.match(out.answer,/Premium at \\$13\\.99\\/month/i);
  assert.match(out.answer,/100 products, 5 members/i);
});
test("Merivo follow-up questions retain product context",()=>{
  const out=engine.answerQuestion({question:"What about analytics?",knowledge,history:[{role:"user",content:"What is Merivo?"}]});
  assert.match(out.answer,/revenue, orders and estimated gross-profit trends/i);
  assert.ok(out.matchedKnowledgeIds.includes("merivo-overview") || out.matchedKnowledgeIds.includes("merivo-modules"));
});
test("cross-brand questions explain Merivo's relationship to Ahmad WebWorks",()=>{
  const out=engine.answerQuestion({question:"Is Merivo part of Ahmad WebWorks?",knowledge});
  assert.match(out.answer,/live product developed by Ahmad WebWorks/i);
  assert.ok(out.matchedKnowledgeIds.includes("merivo-relation"));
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
test("public recruitment questions point to the Join Our Team information",()=>{
  const out=engine.answerQuestion({question:"Are you recruiting team members?",knowledge});
  assert.match(out.answer,/Join Our Team page/i);
  assert.match(out.answer,/does not list specific current vacancies/i);
});
test("does not verify a visitor's claimed founder identity",()=>{
  const out=engine.answerQuestion({question:"Yes, it's me",knowledge:[{id:"founder",source_id:"aw",category:"business",title:"Who founded Ahmad WebWorks?",content:"Ahmad WebWorks was founded by Ahmad Hassan Khan.",keywords:["founder"],priority:85,status:"approved",is_public:true}],history:[{role:"user",content:"Who is the founder?"}]});
  assert.equal(out.intent,"identity_boundary");
  assert.match(out.answer,/can't verify who is using this chat/i);
});


test("Merivo currency and timezone answers describe the public demo exactly",()=>{
  const out=engine.answerQuestion({question:"Which currencies and timezones does Merivo support?",knowledge});
  assert.match(out.answer,/USD, EUR, GBP, PKR/i);
  assert.match(out.answer,/America\/New_York/);
  assert.match(out.answer,/display format only/i);
});
test("Merivo demo notification settings are not presented as real emails",()=>{
  const out=engine.answerQuestion({question:"Does Merivo send real email notifications?",knowledge});
  assert.match(out.answer,/simulated preference toggles/i);
  assert.match(out.answer,/no emails are sent/i);
});
test("Merivo order bulk actions are retrieved from the right feature record",()=>{
  const out=engine.answerQuestion({question:"Can I bulk update orders in Merivo?",knowledge});
  assert.match(out.answer,/selecting multiple orders/i);
  assert.match(out.answer,/processing, shipped or delivered/i);
});


test("Merivo signup explains required email verification",()=>{
  const out=engine.answerQuestion({question:"Do I need to verify my email?",knowledge});
  assert.match(out.answer,/requires email verification/i);
  assert.match(out.answer,/get-started/);
});
test("Merivo password recovery and invitations use the account flow",()=>{
  const out=engine.answerQuestion({question:"How do I reset my Merivo password?",knowledge});
  assert.match(out.answer,/Forgot password link/i);
  assert.match(out.answer,/workspace invitation/i);
});
