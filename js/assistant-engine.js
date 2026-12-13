/* Ahmad WebWorks Assistant — deterministic public-knowledge retrieval engine.
 * Answers are grounded in approved public knowledge. No paid AI API is used.
 */
(function (root, factory) {
  "use strict";
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.AWAssistantEngine = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const STOP_WORDS = new Set([
    "a","an","and","are","as","at","be","can","could","do","does","for","from",
    "get","give","how","i","in","is","it","me","my","of","on","or","please",
    "the","this","to","we","what","when","where","which","who","with","you",
    "your","about","tell","there","would","will","have","has","had","did","ahmad","webworks","merivo","use","uses","using","measure","measures"
  ]);

  const INTENTS = [
    { name:"pricing", category:"pricing", terms:["price","pricing","cost","charges","budget","quote","quotation","estimate","packages","rate","how much","afford","sufficient","enough","dollar","usd","pkr","rupees","cheap","expensive"] },
    { name:"services", category:"service", terms:["service","services","website design","web design","web development","website development","responsive","mobile friendly","redesign","website improvement","fix website"] },
    { name:"portfolio", category:"portfolio", terms:["portfolio","projects","work samples","examples","case study","dua boutique","online store","ecommerce","business dashboard","creative portfolio"] },
    { name:"account", category:"process", terms:["sign up","signup","create account","create workspace","sign in","login","log in","email verification","verify email","verify my email","confirm email","confirm my email","verification link","forgot password","forgot my password","reset password","reset my password","change password","invitation","invitations","accept invitation","workspace access"] },
    { name:"contact", category:"contact", terms:["contact","email","whatsapp","phone","reach you","get in touch","social media","facebook"] },
    { name:"process", category:"process", terms:["start a project","get started","begin","process","workflow","steps","project inquiry","project brief","scope","deliverables"] },
    { name:"timeline", category:"pricing", terms:["timeline","how long","duration","deadline","delivery time","when finish","turnaround"] },
    { name:"location", category:"business", terms:["location","based","where are you","pakistan","overseas","international","remote","outside pakistan"] },
    { name:"founder", category:"business", terms:["founder","owner","who runs","who founded","ahmad hassan khan"] },
    { name:"trust", category:"policy", terms:["experience","reviews","testimonials","clients","results","established","agency"] },
    { name:"privacy", category:"policy", terms:["privacy","security","security policy","data protection","protect my information","save my details","store my data","contact form","data storage","personal information","data retention"] }
  ];

  function normalize(value) {
    return String(value || "").toLowerCase()
      .normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
      .replace(/https?:\/\/\S+/g, " ")
      .replace(/[^a-z0-9+.#\s-]/g, " ")
      .replace(/\s+/g, " ").trim();
  }

  function tokens(value) {
    return normalize(value).split(" ").filter(word => word.length > 1 && !STOP_WORDS.has(word))
      .map(word => word.endsWith("ies") && word.length > 5 ? word.slice(0, -3) + "y" :
        word.endsWith("s") && !word.endsWith("ss") && word.length > 4 ? word.slice(0, -1) : word);
  }

  function detectIntent(question) {
    const q = normalize(question);
    if (/\b(hire|hiring|recruit|recruiting|vacanc|job opening|career|employment|internship|team member)\b/.test(q))
      return { name:"recruitment", category:"policy", score:10 };
    if (/\b(cricket|football|soccer|weather|politics|recipe|homework|exam|movie|anime|game score|stock price|election)\b/.test(q) ||
        /\bwhether\s+(?:a\s+)?(?:project|development)\b/.test(q))
      return { name:"off_topic", category:null, score:10 };

    // Project-start questions must be classified before the generic "project" portfolio signal.
    if (/\b(how does (a|the|my|our) project start|how do i start a project|how can i start a project|how to start a project|start a project|project start|project process|how does your process work|what is your process|your workflow)\b/.test(q))
      return { name:"process", category:"process", score:10 };

    // Budget and price questions take priority over generic words such as "website" or "business".
    if (/\b(how much|how many dollars|price|pricing|cost|charge|budget|quote|quotation|estimate|packages?|rate|afford|sufficient|enough|dollars?|usd|pkr|rupees?|cheap|expensive)\b/.test(q) ||
        /(?:^|\s)(?:rs\.?|₨|\$)\s?\d/.test(q) || /\b\d+(?:\.\d+)?\s?(?:usd|dollars?|pkr|rupees?)\b/.test(q))
      return { name:"pricing", category:"pricing", score:10 };

    if (/\b(website|site)\b/.test(q) && /\b(improve|improvement|update|redesign|fix|moderni[sz]e)\b/.test(q))
      return { name:"existing_site", category:"service", score:9 };

    if (/\b(how long|timeline|deadline|delivery time|turnaround|duration|when can you deliver|when will you deliver|when do you deliver|when is it ready|delivery date)\b/.test(q))
      return { name:"timeline", category:"pricing", score:9 };

    if (/\b(do you have|show me|any|your|recent|what)\b/.test(q) &&
        /\b(project|projects|work|portfolio|website|websites|examples)\b/.test(q))
      return { name:"portfolio", category:"portfolio", score:8 };

    if (/\b(build|create|make|develop|design)\b/.test(q) && /\b(website|websites|site|store|online shop|ecommerce)\b/.test(q))
      return { name:"services", category:"service", score:8 };

    if (/\b(sign up|signup|create account|create workspace|sign in|log in|login|invitation|invitations|accept invitation)\b/.test(q) ||
        (/\b(email|address)\b/.test(q) && /\b(verify|verification|confirm|confirmation)\b/.test(q)) ||
        (/\bpassword\b/.test(q) && /\b(reset|forgot|change)\b/.test(q)))
      return { name:"account", category:"process", score:10 };

    for (const intent of INTENTS.slice(1)) {
      let score = 0;
      for (const term of intent.terms) {
        const t = normalize(term);
        if (q === t) score += 5;
        else if (q.includes(t)) score += t.includes(" ") ? 4 : 2;
      }
      if (score > 0) return { name:intent.name, category:intent.category, score };
    }
    return null;
  }

  function diceSimilarity(a, b) {
    const left = new Set(tokens(a)), right = new Set(tokens(b));
    if (!left.size || !right.size) return 0;
    let overlap = 0;
    for (const word of left) if (right.has(word)) overlap++;
    return (2 * overlap) / (left.size + right.size);
  }

  function scoreRecord(question, record, intent) {
    if (!record || !record.content || !record.title) return -1;
    if (record.status && record.status !== "approved") return -1;
    if (record.is_public === false) return -1;
    // Keep retrieval cross-category: real questions often span services, policies and product details.
    const q = normalize(question), qTokens = new Set(tokens(q));
    const title = normalize(record.title), content = normalize(record.content);
    const keywords = Array.isArray(record.keywords) ? record.keywords : [];
    let score = 0;
    if (intent?.category) score += record.category === intent.category ? 3 : -0.5;
    if (title && q === title) score += 12;
    if (title && q.includes(title)) score += 8;
    for (const keyword of keywords) {
      const key = normalize(keyword);
      if (!key || key === "ahmad webworks" || key === "ahmad" || key === "webworks" || key === "merivo") continue;
      if (q === key) score += 7;
      else if (q.includes(key)) score += key.includes(" ") ? 5 : 3;
      else if (tokens(key).some(word => qTokens.has(word))) score += 1.2;
    }
    for (const word of tokens(title)) if (qTokens.has(word)) score += 2.2;
    const contentTokens = new Set(tokens(content));
    let overlap = 0;
    for (const word of qTokens) if (contentTokens.has(word)) overlap++;
    score += Math.min(overlap, 5) * 0.4;
    score += diceSimilarity(q, title) * 2;
    score += diceSimilarity(q, keywords.join(" ")) * 1.5;
    score += Math.max(-1, Math.min(1, Number(record.priority || 0) / 100));
    return score;
  }

  function getPreviousUserQuestion(history) {
    if (!Array.isArray(history)) return "";
    for (let i = history.length - 1; i >= 0; i--) {
      const item = history[i];
      if (item && item.role === "user") return String(item.content || item.message || "");
    }
    return "";
  }

  function cleanSentence(text, max = 700) {
    const clean = String(text || "").replace(/\s+/g, " ").trim();
    const sentences = clean.split(/(?<=[.!?])\s+/).filter(Boolean);
    let answer = "";
    for (const sentence of sentences.slice(0, 2)) {
      const next = (answer + " " + sentence).trim();
      if (next.length > Math.min(max, 420)) break;
      answer = next;
    }
    if (answer) return answer;
    return clean.length <= max ? clean : clean.slice(0, max - 1).trimEnd() + "…";
  }

  function result(answer, intent, confidence, ids) {
    const publicAnswer = String(answer || "").replace(/\b(Supabase|Brevo)\b/gi, "our service providers").replace(/\s{2,}/g, " ").trim();
    return { answer:publicAnswer, intent, confidence:Number(confidence.toFixed(3)), matchedKnowledgeIds:ids, grounded:true };
  }

  function answerQuestion(options) {
    const question = String(options && options.question || "").trim();
    const knowledge = Array.isArray(options && options.knowledge) ? options.knowledge : [];
    const history = Array.isArray(options && options.history) ? options.history : [];
    if (!question) return result("Please type a question and I'll do my best to help.", null, 1, []);
    const q = normalize(question);

    if (/^(hi|hello|hey|salam|assalam o alaikum|good morning|good afternoon|good evening)$/.test(q))
      return result("Hello! 👋 Welcome to Ahmad WebWorks. I can help with services, projects, pricing and getting started. What would you like to know?", "greeting", 1, []);
    if (/^(thanks|thank you|thx|jazakallah|jazak allah)$/.test(q))
      return result("You're welcome! Let me know if you'd like help with a website project.", "thanks", 1, []);

    // Small, explicit fixes for the remaining questions from the latest live test.
    if (/\\b(account creation|create an account|creating an account|how to signup|how do i sign up|how can i sign up|signup|sign up)\\b/.test(q))
      return result("Create your Merivo account at https://merivo-pw21.vercel.app/get-started. Enter your name, business name, email and password, then open the email confirmation link to activate your account.", "account", 1, []);
    if (/\\b(reach|contact)\\b/.test(q) && /\\b(sign ?up|signup|account|register)\\b/.test(q) && /\\bmerivo\\b/.test(q))
      return result("Contact the Merivo team at contact@ahmadwebworks.dev, or create an account at https://merivo-pw21.vercel.app/get-started. You'll need to verify your email to activate your workspace.", "contact", 1, []);
    if (/\\b(privacy policy|privacy policies|privacy notice|how do you handle my information|how is my data handled)\\b/.test(q))
      return result("Ahmad WebWorks uses the details submitted through its enquiry form to review and respond to project requests. Personal information is not sold. Access controls help protect submitted information, and some records may be retained for legal, security or operational reasons. No online system can guarantee absolute security.", "privacy", 1, []);
    if (/\\b(what services does ahmad webworks provide|what services does ahmad webworks offer|ahmad webworks services|services of ahmad webworks)\\b/.test(q))
      return result("Ahmad WebWorks offers website design, web development, responsive design and improvements to existing websites. We discuss your goals and agree on the pages, features and scope before development begins.", "services", 1, []);
    if (/\bwhat services do you offer\b|\bwhat services do you provide\b/.test(q))
      return result("Ahmad WebWorks provides website design, web development, responsive design and improvements to existing websites. We agree the pages, features and scope with each client before work begins.", "services", 1, []);
    if (/\bwhat can merivo do\b|\bwhat does merivo do\b|\bmerivo features\b/.test(q))
      return result("Merivo brings product catalogues, inventory, orders, customers and business analytics into one workspace. It helps businesses track stock, manage order progress, understand customer activity and review performance.", "capability", 1, []);
    if (/\bdoes your contact form save my details\b|\bdoes the contact form store my details\b/.test(q))
      return result("Yes. The Ahmad WebWorks project enquiry form securely saves the details you submit so the team can review your request and contact you. Please don't include passwords, payment-card details or identity documents.", "privacy", 1, []);
    // Short, direct answers for common questions that previously fell through or pasted raw page text.
    if (/^(what is|what s|whats|tell me about|describe)\s+merivo\??$/.test(q))
      return result("Merivo is a business operations platform that brings products, inventory, orders, customers and performance insights into one workspace. It is a live web application with a public sample-data demo and account sign-up; the product is still in early development.", "business", 1, []);
    // Resolve common Merivo pricing questions explicitly; never let the Free record answer a Premium query.
    const previousQuestionForPlan = getPreviousUserQuestion(history);
    const merivoPlanContext = /\bmerivo\b/i.test(question) || /\bmerivo\b/i.test(previousQuestionForPlan);
    if (merivoPlanContext && /\b(premium|13\.?99|thirteen ninety nine)\b/.test(q))
      return result("Merivo Premium costs $13.99 USD per month. It includes up to 100 products and 5 team members (including the owner), Advanced Analytics with custom date ranges and CSV/Excel exports, Invoicing & Sales Reports, and printable receipts for delivered orders.", "pricing", 1, []);
    if (merivoPlanContext && /\b(free|zero cost|no cost|free plan|free tier)\b/.test(q))
      return result("Merivo Free costs $0/month. It includes the core workspace modules, up to 20 products and 1 team member (the owner).", "pricing", 1, []);
    if (merivoPlanContext && (/\b(plans?|subscription|pricing|price|cost|how much)\b/.test(q) || /^(and second|and the second|what is the second|second plan)\??$/.test(q)))
      return result("Merivo has two plans: Free at $0/month (20 products, 1 member) and Premium at $13.99/month (100 products, 5 members, Advanced Analytics exports/custom ranges, Invoicing & Sales Reports, and printable delivered-order receipts).", "pricing", 1, []);
    if (/\b(merivo|merive)\b/.test(q) && /\b(workspace|account)\b/.test(q) && /\b(secure|security|safe|protected|protect)\b/.test(q))
      return result("Merivo accounts require email verification, and access is through a signed-in account with a workspace or valid invitation. The public information describes these access controls but does not publish a full technical security specification, so I can't make broader security guarantees.", "privacy", 1, []);
    if (/^(what'?s|what s|whats|what is|define)\s+saas\??$/.test(q) || /\bwhat does saas mean\b/.test(q))
      return result("SaaS means Software as a Service: software you use online, usually through a subscription, instead of installing and maintaining it yourself. Merivo is a SaaS-style business operations workspace.", "definition", 1, []);
    if (/\bwhat is saas\b|\bwhat does saas mean\b/.test(q))
      return result("SaaS means Software as a Service: software you access online, usually through a subscription, instead of installing and maintaining it yourself. Merivo is an example of a SaaS-style business workspace.", "definition", 1, []);
    if (/\b(security|secure|protect)\b/.test(q) && /\b(customers?|clients?|information|data|details|privacy)\b/.test(q))
      return result("Ahmad WebWorks uses access controls and server-side processing to help protect information shared through its website. We limit use of enquiry details to responding to requests and maintaining necessary records; no online system can guarantee absolute security.", "privacy", 1, []);
    if (/\b(merivo|merive)\b/.test(q) && /\b(link|url|website|visit|open)\b/.test(q))
      return result("You can visit Merivo at https://merivo-pw21.vercel.app/ to explore the product, or create an account at https://merivo-pw21.vercel.app/get-started.", "contact", 1, []);
    if (/\b(merivo|merive)\b/.test(q) && /\b(live|under development|development|real product|just demo|only demo)\b/.test(q))
      return result("Merivo is a live web application with a working public demo and account sign-up. The product is still in early development, so the demo uses sample data and should not be mistaken for a live customer workspace.", "business", 1, []);
    if (/\b(contact|email|reach)\b/.test(q) && /\bmerivo\b/.test(q))
      return result("You can contact the Merivo team at contact@ahmadwebworks.dev. The contact form opens your email app with a pre-addressed message; it does not store the message on the Merivo website.", "contact", 1, []);
    if (/\b(create|set up|make)\b/.test(q) && /\b(workspace|account)\b/.test(q))
      return result("To create a Merivo workspace, visit https://merivo-pw21.vercel.app/get-started, enter your name, business name, email and password, then verify your email using the confirmation link.", "account", 1, []);
    const previousQuestion = getPreviousUserQuestion(history);
    const followUpCue = /^(and|also|what about|how about|what does it do|how does it work|what can it do|tell me more|more about it|more details|can you explain)\b/.test(q);
    let merivoQuery = /\bmerivo\b/i.test(question) || (followUpCue && /\bmerivo\b/i.test(previousQuestion));
    const bothBrandQuery = /\bahmad webworks\b/i.test(question) && /\bmerivo\b/i.test(question);
    let intent = detectIntent(question);
    // Account and login questions belong to Merivo unless the visitor explicitly asks about Ahmad WebWorks.
    if (!merivoQuery && intent?.name === "account" && !/\bahmad webworks\b/i.test(question)) merivoQuery = true;
    // Merivo has its own public knowledge domain; do not route its questions into AW canned replies.
    if (merivoQuery && intent?.name !== "account") intent = null;
    const brandOverviewQuestion = /^(what is|tell me about|describe|explain)?\s*(ahmad webworks|merivo)\??$/.test(q);
    if (brandOverviewQuestion) {
      const isMerivo = /merivo/.test(q);
      const record = knowledge.find(r => r && r.status === "approved" && r.is_public !== false &&
        (isMerivo ? r.metadata?.site === "merivo" && (r.slug === "merivo-overview" || /what is merivo/i.test(r.title || "")) :
          /what is ahmad webworks/i.test(r.title || "")));
      if (record) return result(cleanSentence(record.content, 700), isMerivo ? "business" : "business", 1, record.id ? [record.id] : []);
    }
    if (bothBrandQuery && /\b(part of|owned by|developed by|built by|product of|behind)\b/.test(q)) {
      const relationship = knowledge.find(r => r && r.slug === "merivo-aw-relationship" && r.status === "approved" && r.is_public !== false);
      if (relationship) return result(cleanSentence(relationship.content, 700), "business", 1, relationship.id ? [relationship.id] : []);
    }
    let searchQuestion = question;
    const identityClaim = /^(yes|yeah|yep|that's me|that is me|correct|exactly|no[, ]+i am|i am the founder|i'm the founder|i m the founder|i am ahmad|i'm ahmad|i m ahmad|i am ahmad hassan khan|i'm ahmad hassan khan|i m ahmad hassan khan)\b/.test(q) ||
      /\b(i am|i'm|i m) (the )?(founder|owner)\b/.test(q);
    const explicitFollowUp = /^(and|also|what about|how about|what does it do|how does it work|what can it do|tell me more|more about it|more details|can you explain|yes|yeah|yep|that's me|that is me|correct|exactly)\b/.test(q);
    if (identityClaim && (detectIntent(previousQuestion)?.name === "founder" || /\b(founder|owner)\b/.test(q))) {
      return result("I can share public information about Ahmad WebWorks, but I can't verify who is using this chat or confirm anyone's identity. The public business information lists Ahmad Hassan Khan as the founder.", "identity_boundary", 1,
        knowledge.filter(r => r && r.category === "business" && r.status === "approved" && r.is_public !== false &&
          /founded by Ahmad Hassan Khan/i.test(r.content || "")).map(r => r.id).filter(Boolean).slice(0,1));
    }
    if (explicitFollowUp && previousQuestion) {
      if (!intent && !merivoQuery) intent = detectIntent(previousQuestion);
      if (merivoQuery || !intent) searchQuestion = question + " " + previousQuestion;
    }
    if (merivoQuery && tokens(q).length === 0) {
      const overview = knowledge.find(r => r && r.metadata?.site === "merivo" &&
        (r.slug === "merivo-overview" || /what is merivo/i.test(r.title || "")));
      if (overview) return result(cleanSentence(overview.content, 700), "business", 1, overview.id ? [overview.id] : []);
    }

    if (intent?.name === "recruitment") {
      const joinPage = knowledge.find(r => r && r.status === "approved" && r.is_public !== false &&
        /join our team|join-team/i.test((r.title || "") + " " + (r.content || "")));
      return result("Our public website has a Join Our Team page where interested people can share their professional details and portfolio. It does not list specific current vacancies. See https://ahmadwebworks.dev/join-team.html.",
        "recruitment", 1, joinPage?.id ? [joinPage.id] : []);
    }
    if (intent?.name === "off_topic")
      return result("That's outside my role at Ahmad WebWorks. I can help with our website services, portfolio, pricing or project inquiries.", "off_topic", 1, []);

    // Do not retrieve knowledge from one or two generic keywords without a clear intent.
    const queryTokens = tokens(q);
    const genericSignals = new Set(["project","projects","development","service","services","website","websites","site","work"]);
    if (!merivoQuery && !intent && queryTokens.length <= 2 && queryTokens.some(word => genericSignals.has(word))) {
      return result("I don't have verified information about that yet. I can help with Ahmad WebWorks services, projects, pricing or project inquiries.", "fallback", 0, []);
    }

    const candidates = knowledge
      .filter(record => record && record.content && record.title)
      .filter(record => bothBrandQuery || (merivoQuery ? record.metadata?.site === "merivo" : record.metadata?.site !== "merivo"))
      .map(record => ({ record, score:scoreRecord(searchQuestion, record, intent) }))
      .filter(item => item.score >= 0)
      .sort((a,b) => b.score - a.score);

    if (!candidates.length || candidates[0].score < 4.5) {
      if (intent?.name === "pricing")
        return result("I don't have a verified published price for that request. Ahmad WebWorks quotes depend on the agreed pages, features and content; Merivo's public website does not publish exact subscription prices.", "pricing", 0, []);
      if (intent?.name === "timeline")
        return result("I don't have a standard delivery time to quote. The timeline is agreed after the pages, content and features are understood.", "timeline", 0, []);
      return result(merivoQuery
        ? "I don't have verified public information about that Merivo detail yet. I can help with its published modules, capabilities, demo status and contact information."
        : "I don't have verified information about that yet. I can help with Ahmad WebWorks services, projects, pricing or project inquiries.", "fallback", 0, []);
    }

    const best = candidates[0], second = candidates[1];
    const margin = second ? best.score - second.score : best.score;
    if (second && margin < 0.25 && best.score < 7)
      return result("I’m not sure which detail you mean. Are you asking about our services, a portfolio project or pricing?", "clarify", 0.4, []);

    // Combine a few strongly related public records for broad questions, without dumping the whole library.
    const selected = [best];
    for (const candidate of candidates.slice(1, 4)) {
      if (selected.length >= 2) break;
      if (candidate.score < Math.max(4.5, best.score * 0.72)) continue;
      if (intent?.category && candidate.record.category !== intent.category) continue;
      const nearDuplicate = selected.some(item => diceSimilarity(item.record.content, candidate.record.content) > 0.78);
      if (nearDuplicate) continue;
      selected.push(candidate);
    }
    const parts = selected.map((item) => cleanSentence(item.record.content, 420));
    const answer = parts.join("\n\n");
    const ids = selected.map(item => item.record.id).filter(Boolean);
    return result(answer, intent ? intent.name : best.record.category,
      Math.max(0.55, Math.min(0.98, best.score / 12)), ids);
  }

  return { normalize, tokens, detectIntent, diceSimilarity, scoreRecord, answerQuestion };
});
