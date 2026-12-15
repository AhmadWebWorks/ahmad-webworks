const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({
  "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
}[c]));
const safeURL = value => { try { const u = new URL(value); return ["https:","http:"].includes(u.protocol) ? u.href : null; } catch { return null; } };
const slugify = value => String(value || "").toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const dateLabel = value => value ? new Date(value).toLocaleDateString(undefined,{year:"numeric",month:"short",day:"numeric"}) : "—";
const statusLabel = value => String(value || "pending").replaceAll("_"," ").replace(/\b\w/g,c=>c.toUpperCase());

export async function initPartnerWorkspace(db, user) {
  const root = document.getElementById("partnerWorkspace");
  if (!root || !user) return;
  root.innerHTML = `
    <div class="partner-studio">
      <header class="ps-header">
        <div><span class="portal-eyebrow">AHMAD WEBWORKS · PARTNER NETWORK</span><h2>Partner Studio</h2><p>Manage your brand, services, portfolio and incoming opportunities.</p></div>
        <div class="ps-header-actions"><span id="psProfileState" class="portal-status">Loading</span><a id="psPublicLink" class="btn btn-primary hidden" target="_blank" rel="noopener">View public profile ↗</a></div>
      </header>
      <nav class="ps-nav" aria-label="Partner workspace sections">
        <button class="active" data-tab="overview">Overview</button><button data-tab="profile">Brand profile</button><button data-tab="services">Services</button><button data-tab="portfolio">Portfolio</button><button data-tab="inquiries">Inquiries <span id="psLeadBadge">0</span></button>
      </nav>
      <div id="psNotice" class="ps-notice" role="status" aria-live="polite"></div>
      <section class="ps-view active" data-view="overview" id="psOverview"></section>
      <section class="ps-view" data-view="profile" id="psProfile"></section>
      <section class="ps-view" data-view="services" id="psServices"></section>
      <section class="ps-view" data-view="portfolio" id="psPortfolio"></section>
      <section class="ps-view" data-view="inquiries" id="psInquiries"></section>
    </div>`;
  const state = { profile:null, services:[], projects:[], leads:[], tab:"overview" };
  const notice = text => { root.querySelector("#psNotice").textContent = text || ""; };
  const switchTab = tab => {
    state.tab = tab;
    root.querySelectorAll("[data-tab]").forEach(b=>b.classList.toggle("active",b.dataset.tab===tab));
    root.querySelectorAll("[data-view]").forEach(v=>v.classList.toggle("active",v.dataset.view===tab));
  };
  root.querySelector(".ps-nav").addEventListener("click",e=>{const b=e.target.closest("[data-tab]");if(b)switchTab(b.dataset.tab);});
  const refresh = async () => {
    const [p,s,w,l] = await Promise.all([
      db.from("partner_profiles").select("*").eq("owner_id",user.id).maybeSingle(),
      db.from("partner_services").select("*").order("sort_order").order("created_at",{ascending:false}),
      db.from("partner_projects").select("*").order("created_at",{ascending:false}),
      db.from("partner_leads").select("*").order("created_at",{ascending:false})
    ]);
    for (const r of [p,s,w,l]) if(r.error) throw r.error;
    state.profile=p.data;state.services=s.data||[];state.projects=w.data||[];state.leads=l.data||[];
    render();
  };
  const profileApproved = state => state.profile?.review_status==="approved" && state.profile?.is_active;
  const render = () => {
    const p=state.profile, approved=profileApproved(state), pub=p&&approved;
    const publicLink=root.querySelector("#psPublicLink");
    publicLink.classList.toggle("hidden",!pub);
    if(pub) publicLink.href="partner.html?slug="+encodeURIComponent(p.slug);
    const profileState=root.querySelector("#psProfileState");
    profileState.textContent=!p?"Profile not submitted":p.review_status==="approved"?(p.is_active?"Approved · Public":"Approved · Hidden"):statusLabel(p.review_status);
    const liveLeads=state.leads.filter(x=>x.status!=="Closed").length;
    root.querySelector("#psLeadBadge").textContent=state.leads.length;
    root.querySelector("#psOverview").innerHTML=`
      <div class="ps-welcome"><div><span class="ps-kicker">YOUR PROFESSIONAL WORKSPACE</span><h3>${esc(p?.display_name||user.email||"Partner")}</h3><p>${approved?"Your public partner page is active. Keep your services and case studies current.":"Complete your brand profile and submit it for Founder approval to activate your public page."}</p></div><div class="ps-avatar">${p?.avatar_url&&safeURL(p.avatar_url)?'<img src="'+esc(safeURL(p.avatar_url))+'" alt="">':esc((p?.display_name||"P").slice(0,1).toUpperCase())}</div></div>
      ${!approved?'<div class="ps-callout"><strong>Public profile access</strong><p>Your profile must be approved and active before your page, services and portfolio appear publicly. Individual services and projects also require approval before publishing.</p><button class="act primary" data-jump="profile">Complete brand profile</button></div>':''}
      <div class="ps-metrics"><article><span>Published services</span><strong>${state.services.filter(x=>x.content_status==="published").length}</strong><small>${state.services.length} total entries</small></article><article><span>Portfolio projects</span><strong>${state.projects.filter(x=>x.content_status==="published").length}</strong><small>${state.projects.length} total entries</small></article><article><span>Open inquiries</span><strong>${liveLeads}</strong><small>${state.leads.length} total received</small></article><article><span>New inquiries</span><strong>${state.leads.filter(x=>x.status==="New").length}</strong><small>Awaiting your response</small></article></div>
      <div class="ps-overview-grid"><section class="ps-card"><div class="ps-section-head"><div><span class="ps-kicker">PUBLISHING CHECKLIST</span><h4>Build your public presence</h4></div></div>
      ${[['profile',p?'Brand profile saved':'Create brand profile',!!p],['services','Add at least one service',state.services.length>0],['portfolio','Showcase a completed project',state.projects.length>0]].map(([tab,label,done])=>'<button class="ps-check" data-jump="'+tab+'"><span class="'+(done?'done':'')+'">'+(done?'✓':'○')+'</span>'+esc(label)+'<b>›</b></button>').join('')}</section>
      <section class="ps-card"><div class="ps-section-head"><div><span class="ps-kicker">RECENT ACTIVITY</span><h4>Latest inquiries</h4></div><button class="act" data-jump="inquiries">View inbox</button></div>
      ${state.leads.slice(0,4).map(l=>'<div class="ps-activity"><div><strong>'+esc(l.client_name)+'</strong><small>'+esc(l.project_details.slice(0,90))+'</small></div><span class="ps-state">'+esc(l.status)+'</span></div>').join('')||'<p class="ps-muted">Your project inquiries will appear here.</p>'}</section></div>`;
    renderProfile();renderServices();renderProjects();renderLeads();
  };
  const renderProfile = () => {
    const p=state.profile||{};
    root.querySelector("#psProfile").innerHTML=`
      <div class="ps-section-head"><div><span class="ps-kicker">IDENTITY & POSITIONING</span><h3>Brand profile</h3><p>Present your professional identity consistently across the Ahmad WebWorks partner directory.</p></div></div>
      <form id="psProfileForm" class="ps-card ps-form-grid">
        <label>Display name<input name="display_name" maxlength="100" required value="${esc(p.display_name)}"></label><label>Brand title<input name="brand_title" maxlength="120" required value="${esc(p.brand_title)}" placeholder="e.g. Shopify Expert"></label>
        <label class="ps-span">Profile photo / logo<input name="avatar" type="file" accept="image/png,image/jpeg,image/webp,image/gif"><small>PNG, JPG, WebP or GIF · max 5 MB</small></label>
        <label class="ps-span">Professional bio<textarea name="bio" rows="4" maxlength="1200" required>${esc(p.bio)}</textarea></label>
        <label>Primary niche<input name="niche" maxlength="160" value="${esc(p.niche)}" placeholder="E-commerce, Branding..."></label><label>Skills<input name="skills" maxlength="500" value="${esc((p.skills||[]).join(", "))}" placeholder="Shopify, UX, SEO"></label>
        <label class="ps-span">External portfolio links<textarea name="portfolio_links" rows="3" placeholder="One https:// URL per line">${esc((p.portfolio_links||[]).join("\n"))}</textarea></label>
        <div class="ps-form-foot ps-span"><p>Saving profile changes sends the profile back to Pending Approval. Your existing public page may be temporarily hidden until re-approved.</p><button class="btn btn-primary" type="submit">Save & submit for approval</button></div>
      </form>`;
    root.querySelector("#psProfileForm").addEventListener("submit",async e=>{
      e.preventDefault();const form=e.currentTarget,button=e.submitter;button.disabled=true;notice("Saving brand profile…");
      try{
        const v=new FormData(form);let avatarUrl=state.profile?.avatar_url||null;const file=v.get("avatar");
        if(file?.size){if(file.size>5*1024*1024)throw new Error("Choose an image smaller than 5 MB.");const ext=(file.name.split(".").pop()||"jpg").toLowerCase().replace(/[^a-z0-9]/g,"")||"jpg";const path=user.id+"/"+Date.now()+"."+ext;const up=await db.storage.from("partner-assets").upload(path,file,{contentType:file.type,upsert:false});if(up.error)throw up.error;avatarUrl=db.storage.from("partner-assets").getPublicUrl(path).data.publicUrl;}
        const name=String(v.get("display_name")||"").trim();const brand=String(v.get("brand_title")||"").trim();if(name.length<2||!brand)throw new Error("Enter a display name and brand title.");
        const payload={owner_id:user.id,display_name:name,brand_title:brand,slug:state.profile?.slug||((slugify(name)||"partner")+"-"+user.id.slice(0,6)),avatar_url:avatarUrl,bio:String(v.get("bio")||"").trim(),niche:String(v.get("niche")||"").trim(),skills:String(v.get("skills")||"").split(",").map(x=>x.trim()).filter(Boolean).slice(0,20),portfolio_links:String(v.get("portfolio_links")||"").split(/\r?\n/).map(x=>safeURL(x.trim())).filter(Boolean).slice(0,10)};
        const out=await db.from("partner_profiles").upsert(payload,{onConflict:"owner_id"}).select().single();if(out.error)throw out.error;state.profile=out.data;render();notice("Profile saved and submitted for Founder approval.");
      }catch(err){notice(err.message||"Could not save profile.");}finally{button.disabled=false;}
    });
  };
  const renderServices = () => {
    root.querySelector("#psServices").innerHTML=`
      <div class="ps-section-head"><div><span class="ps-kicker">WHAT CLIENTS CAN HIRE YOU FOR</span><h3>Services catalogue</h3><p>Create clear service listings. Founder approval is required before a listing appears publicly.</p></div><button class="btn btn-primary" data-action="new-service">+ Add service</button></div>
      <form id="psServiceForm" class="ps-card ps-form-grid hidden"><input type="hidden" name="id"><label>Service title<input name="title" maxlength="120" required></label><label>Category<input name="category" maxlength="80" placeholder="E-commerce, Design..."></label><label class="ps-span">Description<textarea name="description" rows="3" maxlength="1200" required></textarea></label><label>Pricing display<input name="price_label" maxlength="100" placeholder="Custom quote / Starting from..."></label><label>Typical delivery<input name="delivery_time" maxlength="80" placeholder="e.g. 5–7 business days"></label><div class="ps-form-foot ps-span"><button class="btn btn-primary" type="submit">Submit service</button><button class="act" type="button" data-action="cancel-form">Cancel</button></div></form>
      <div class="ps-content-grid">${state.services.map(s=>'<article class="ps-content-card"><div class="ps-content-top"><span class="ps-state '+esc(s.content_status)+'">'+esc(statusLabel(s.content_status))+'</span><small>'+dateLabel(s.updated_at)+'</small></div><h4>'+esc(s.title)+'</h4><p>'+esc(s.description)+'</p><div class="ps-meta">'+(s.category?'<span>'+esc(s.category)+'</span>':'')+(s.price_label?'<span>'+esc(s.price_label)+'</span>':'')+(s.delivery_time?'<span>'+esc(s.delivery_time)+'</span>':'')+'</div><div class="ps-card-actions"><button class="act" data-action="edit-service" data-id="'+s.id+'">Edit</button><button class="act danger" data-action="delete-service" data-id="'+s.id+'">Delete</button></div></article>').join('')||'<div class="ps-empty">No services yet. Add your first service to start building your catalogue.</div>'}</div>`;
    root.querySelector("#psServiceForm").addEventListener("submit",async e=>{e.preventDefault();const f=e.currentTarget,b=e.submitter;b.disabled=true;try{const v=new FormData(f),id=v.get("id");const payload={partner_id:state.profile?.id,title:String(v.get("title")||"").trim(),category:String(v.get("category")||"").trim(),description:String(v.get("description")||"").trim(),price_label:String(v.get("price_label")||"").trim(),delivery_time:String(v.get("delivery_time")||"").trim()};if(!payload.partner_id)throw new Error("Submit your brand profile first.");const q=id?db.from("partner_services").update(payload).eq("id",id):db.from("partner_services").insert(payload);const out=await q;if(out.error)throw out.error;await refresh();notice("Service saved. It is Pending Founder Approval.");}catch(err){notice(err.message||"Could not save service.");}finally{b.disabled=false;}});
  };
  const renderProjects = () => {
    root.querySelector("#psPortfolio").innerHTML=`
      <div class="ps-section-head"><div><span class="ps-kicker">PROOF OF YOUR WORK</span><h3>Portfolio & case studies</h3><p>Show the challenge, your approach and the outcome. Only approved case studies appear on your public profile.</p></div><button class="btn btn-primary" data-action="new-project">+ Add project</button></div>
      <form id="psProjectForm" class="ps-card ps-form-grid hidden"><input type="hidden" name="id"><label>Project title<input name="title" maxlength="140" required></label><label>Industry / niche<input name="industry" maxlength="100" placeholder="Retail, SaaS..."></label><label class="ps-span">Short summary<textarea name="summary" rows="2" maxlength="280" required></textarea></label><label class="ps-span">Case study / project details<textarea name="description" rows="4" maxlength="3000" required placeholder="The brief, challenge, your approach and what you delivered."></textarea></label><label>Project URL<input name="project_url" type="url" placeholder="https://..."></label><label>Services / tools used<input name="services_used" maxlength="300" placeholder="Shopify, UI design, SEO"></label><label class="ps-span">Outcome / results<textarea name="results" rows="2" maxlength="1000" placeholder="Use real, verifiable outcomes only."></textarea></label><label class="ps-span">Cover image<input name="cover" type="file" accept="image/png,image/jpeg,image/webp,image/gif"><small>Optional · max 5 MB</small></label><div class="ps-form-foot ps-span"><button class="btn btn-primary" type="submit">Submit case study</button><button class="act" type="button" data-action="cancel-form">Cancel</button></div></form>
      <div class="ps-content-grid ps-project-grid">${state.projects.map(p=>'<article class="ps-content-card">'+(p.cover_image_url&&safeURL(p.cover_image_url)?'<img class="ps-project-cover" src="'+esc(safeURL(p.cover_image_url))+'" alt="">':'')+'<div class="ps-content-top"><span class="ps-state '+esc(p.content_status)+'">'+esc(statusLabel(p.content_status))+'</span><small>'+dateLabel(p.updated_at)+'</small></div><h4>'+esc(p.title)+'</h4><p>'+esc(p.summary)+'</p><div class="ps-meta">'+(p.industry?'<span>'+esc(p.industry)+'</span>':'')+(p.services_used||[]).map(x=>'<span>'+esc(x)+'</span>').join('')+'</div><div class="ps-card-actions"><button class="act" data-action="edit-project" data-id="'+p.id+'">Edit</button><button class="act danger" data-action="delete-project" data-id="'+p.id+'">Delete</button></div></article>').join('')||'<div class="ps-empty">Your portfolio is waiting. Add a project to show clients the quality and range of your work.</div>'}</div>`;
    root.querySelector("#psProjectForm").addEventListener("submit",async e=>{e.preventDefault();const f=e.currentTarget,b=e.submitter;b.disabled=true;try{const v=new FormData(f),id=v.get("id");let coverUrl=state.projects.find(x=>x.id===id)?.cover_image_url||null;const file=v.get("cover");if(file?.size){if(file.size>5*1024*1024)throw new Error("Choose an image smaller than 5 MB.");const ext=(file.name.split(".").pop()||"jpg").toLowerCase().replace(/[^a-z0-9]/g,"")||"jpg";const path=user.id+"/projects/"+Date.now()+"."+ext;const up=await db.storage.from("partner-assets").upload(path,file,{contentType:file.type,upsert:false});if(up.error)throw up.error;coverUrl=db.storage.from("partner-assets").getPublicUrl(path).data.publicUrl;}const payload={partner_id:state.profile?.id,title:String(v.get("title")||"").trim(),industry:String(v.get("industry")||"").trim(),summary:String(v.get("summary")||"").trim(),description:String(v.get("description")||"").trim(),project_url:safeURL(String(v.get("project_url")||"").trim()),services_used:String(v.get("services_used")||"").split(",").map(x=>x.trim()).filter(Boolean).slice(0,20),results:String(v.get("results")||"").trim(),cover_image_url:coverUrl};if(!payload.partner_id)throw new Error("Submit your brand profile first.");const q=id?db.from("partner_projects").update(payload).eq("id",id):db.from("partner_projects").insert(payload);const out=await q;if(out.error)throw out.error;await refresh();notice("Case study saved. It is Pending Founder Approval.");}catch(err){notice(err.message||"Could not save project.");}finally{b.disabled=false;}});
  };
  const renderLeads = () => {
    root.querySelector("#psInquiries").innerHTML=`
      <div class="ps-section-head"><div><span class="ps-kicker">CLIENT RELATIONSHIP INBOX</span><h3>Project inquiries</h3><p>Track the conversation stage for every lead submitted through your public partner page.</p></div></div>
      <div class="ps-lead-summary"><span><b>${state.leads.length}</b> total inquiries</span><span><b>${state.leads.filter(x=>x.status==="New").length}</b> new</span><span><b>${state.leads.filter(x=>x.status==="In Discussion").length}</b> in discussion</span><span><b>${state.leads.filter(x=>x.status==="Active").length}</b> active</span></div>
      <div class="ps-table-wrap">${state.leads.length?'<table class="ps-table"><thead><tr><th>Client</th><th>Project brief</th><th>Received</th><th>Pipeline stage</th></tr></thead><tbody>'+state.leads.map(l=>'<tr><td><strong>'+esc(l.client_name)+'</strong><small>'+esc(l.contact_email||l.contact_phone||"No contact details")+'</small></td><td>'+esc(l.project_details)+'</td><td>'+dateLabel(l.created_at)+'</td><td><select data-lead-status="'+l.id+'">'+["New","In Discussion","Active","Closed"].map(x=>'<option '+(l.status===x?'selected':'')+'>'+x+'</option>').join('')+'</select></td></tr>').join('')+'</tbody></table>':'<div class="ps-empty">No inquiries yet. Your public project form will send new opportunities here.</div>'}</div>`;
    root.querySelectorAll("[data-lead-status]").forEach(el=>el.addEventListener("change",async()=>{el.disabled=true;const out=await db.from("partner_leads").update({status:el.value}).eq("id",el.dataset.leadStatus);if(out.error){notice(out.error.message);el.disabled=false;return;}notice("Inquiry status updated.");el.disabled=false;}));
  };
  root.addEventListener("click",async e=>{
    const jump=e.target.closest("[data-jump]");if(jump){switchTab(jump.dataset.jump);return;}
    const b=e.target.closest("[data-action]");if(!b)return;const action=b.dataset.action;
    if(action==="new-service"||action==="new-project"){const id=action==="new-service"?"psServiceForm":"psProjectForm";const f=root.querySelector("#"+id);f.reset();f.elements.id.value="";f.classList.remove("hidden");f.scrollIntoView({behavior:"smooth",block:"start"});return;}
    if(action==="cancel-form"){b.closest("form").classList.add("hidden");return;}
    const isService=action.includes("service"),collection=isService?state.services:state.projects,item=collection.find(x=>x.id===b.dataset.id);if(!item)return;
    if(action.startsWith("delete-")){if(!confirm("Delete this entry? This cannot be undone."))return;b.disabled=true;const out=await db.from(isService?"partner_services":"partner_projects").delete().eq("id",item.id);if(out.error)notice(out.error.message);else{await refresh();notice("Entry deleted.");}return;}
    if(action.startsWith("edit-")){const f=root.querySelector(isService?"#psServiceForm":"#psProjectForm");f.reset();f.classList.remove("hidden");for(const [k,v] of Object.entries(item)){if(f.elements[k])f.elements[k].value=Array.isArray(v)?v.join(", "):v??"";}f.elements.id.value=item.id;f.scrollIntoView({behavior:"smooth",block:"start"});}
  });
  try{await refresh();}catch(err){root.innerHTML='<div class="ps-empty">Partner Studio could not load: '+esc(err.message||"Please refresh and try again.")+'</div>';}
}

export async function initPartnerAdmin(db) {
  const root=document.getElementById("partnerAdminMount");if(!root)return;
  root.innerHTML=`
    <div class="partner-admin-grid">
      <section class="portal-overview-panel"><span class="portal-eyebrow">ACCESS</span><h3>Invite a Partner</h3><form id="partnerInviteForm" class="fields"><label>Partner Name<input name="full_name" maxlength="100" required></label><label>Email<input name="email" type="email" required></label><button class="btn btn-primary" type="submit">Send Partner Invitation</button><p id="partnerInviteMsg" class="msg"></p></form></section>
      <section class="portal-overview-panel"><span class="portal-eyebrow">PUBLIC DIRECTORY</span><h3>Partner Profiles</h3><div id="partnerAdminProfiles"></div></section>
    </div>
    <section class="portal-overview-panel"><span class="portal-eyebrow">CONTENT GOVERNANCE</span><h3>Services & Portfolio Review</h3><p class="muted">Approve partner content before it appears on public profiles.</p><div id="partnerAdminContent"></div></section>
    <section class="portal-overview-panel"><span class="portal-eyebrow">REFERRAL PIPELINE</span><h3>Partner Inquiries & Commission Notes</h3><div id="partnerAdminLeads" class="tablewrap"></div></section>`;
  root.querySelector("#partnerInviteForm").addEventListener("submit",async e=>{e.preventDefault();const f=e.currentTarget,b=e.submitter,v=new FormData(f),out=root.querySelector("#partnerInviteMsg");b.disabled=true;out.textContent="Sending invitation…";try{const r=await db.functions.invoke("invite-partner",{body:{action:"invite_partner",email:v.get("email"),full_name:v.get("full_name")}});if(r.error)throw r.error;if(r.data?.error)throw new Error(r.data.error);out.textContent=r.data.message||"Partner invitation sent.";f.reset();await refresh();}catch(err){out.textContent=err.message||"Invitation failed.";}finally{b.disabled=false;}});
  root.addEventListener("click",async e=>{const b=e.target.closest("[data-admin-action]");if(!b)return;b.disabled=true;try{const table=b.dataset.table,id=b.dataset.id,action=b.dataset.adminAction;const update=action==="approve"?{content_status:"published"}:action==="reject"?{content_status:"rejected"}:{is_active:b.dataset.active!=="true"};const {error}=await db.from(table).update(update).eq("id",id);if(error)throw error;await refresh();}catch(err){alert(err.message);}finally{b.disabled=false;}});
  root.addEventListener("click",async e=>{const b=e.target.closest("[data-partner-action]");if(!b)return;b.disabled=true;try{const action=b.dataset.partnerAction,update=action==="approve"?{review_status:"approved",is_active:true}:action==="reject"?{review_status:"rejected",is_active:false}:{is_active:b.dataset.active!=="true"};const {error}=await db.from("partner_profiles").update(update).eq("id",b.dataset.id);if(error)throw error;await refresh();}catch(err){alert(err.message);}finally{b.disabled=false;}});
  root.addEventListener("change",async e=>{const el=e.target.closest("[data-lead-field]");if(!el)return;const {error}=await db.from("partner_leads").update({[el.dataset.leadField]:el.value}).eq("id",el.dataset.id);if(error)alert(error.message);});
  async function refresh(){
    const [pr,sr,wr,lr]=await Promise.all([db.from("partner_profiles").select("*").order("created_at",{ascending:false}),db.from("partner_services").select("*").order("created_at",{ascending:false}),db.from("partner_projects").select("*").order("created_at",{ascending:false}),db.from("partner_leads").select("*").order("created_at",{ascending:false})]);
    for(const r of [pr,sr,wr,lr])if(r.error)throw r.error;const profiles=pr.data||[],services=sr.data||[],projects=wr.data||[],leads=lr.data||[];
    root.querySelector("#partnerAdminProfiles").innerHTML=profiles.map(p=>'<article class="partner-admin-card"><div><strong>'+esc(p.display_name)+'</strong><p class="muted">'+esc(p.brand_title)+' · '+esc(p.review_status)+' · '+(p.is_active?"Active":"Inactive")+'</p></div><div class="actions"><button class="act primary" data-partner-action="approve" data-id="'+p.id+'">Approve</button><button class="act danger" data-partner-action="reject" data-id="'+p.id+'">Reject</button><button class="act" data-partner-action="toggle" data-active="'+p.is_active+'" data-id="'+p.id+'">'+(p.is_active?"Hide":"Activate")+'</button></div></article>').join("")||'<p class="muted">No partner profiles submitted yet.</p>';
    const content=[...services.map(x=>({...x,_table:"partner_services",_kind:"Service"})),...projects.map(x=>({...x,_table:"partner_projects",_kind:"Project"}))].sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
    root.querySelector("#partnerAdminContent").innerHTML=content.map(x=>{const p=profiles.find(z=>z.id===x.partner_id);return '<article class="partner-admin-card"><div><strong>'+esc(x._kind)+': '+esc(x.title)+'</strong><p class="muted">'+esc(p?.display_name||"Partner")+' · '+esc(statusLabel(x.content_status))+'</p></div><div class="actions"><button class="act primary" data-admin-action="approve" data-table="'+x._table+'" data-id="'+x.id+'">Publish</button><button class="act danger" data-admin-action="reject" data-table="'+x._table+'" data-id="'+x.id+'">Reject</button></div></article>';}).join("")||'<p class="muted">No partner content submitted yet.</p>';
    root.querySelector("#partnerAdminLeads").innerHTML=leads.length?'<table><thead><tr><th>Partner</th><th>Client / Contact</th><th>Project</th><th>Date</th><th>Status</th><th>Commission</th></tr></thead><tbody>'+leads.map(l=>{const p=profiles.find(x=>x.id===l.partner_id);return '<tr><td>'+esc(p?.display_name||"Partner")+'</td><td><strong>'+esc(l.client_name)+'</strong><br><small>'+esc(l.contact_email||l.contact_phone||"")+'</small></td><td>'+esc(l.project_details)+'</td><td>'+dateLabel(l.created_at)+'</td><td><select data-lead-field="status" data-id="'+l.id+'">'+["New","In Discussion","Active","Closed"].map(s=>'<option '+(l.status===s?"selected":"")+'>'+s+'</option>').join("")+'</select></td><td><select data-lead-field="commission_status" data-id="'+l.id+'">'+["Not set","Pending","Paid"].map(s=>'<option '+(l.commission_status===s?"selected":"")+'>'+s+'</option>').join("")+'</select><input aria-label="Commission note" data-lead-field="commission_note" data-id="'+l.id+'" value="'+esc(l.commission_note||"")+'" placeholder="Optional note"></td></tr>';}).join("")+'</tbody></table>':'<p class="muted">No partner inquiries received yet.</p>';
  }
  try{await refresh();}catch(err){root.innerHTML='<p class="msg">'+esc(err.message||"Partner admin could not load.")+'</p>';}
}
