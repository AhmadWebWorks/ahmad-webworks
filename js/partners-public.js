import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const db=createClient("https://vxdzyfbxcorxqysvlzgn.supabase.co","sb_publishable_egeeneg2jGd6y2yotB_Bdw_FR2XMVJB");
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const safeUrl=s=>{try{const u=new URL(s);return ["https:","http:"].includes(u.protocol)?u.href:null}catch{return null}};
const params=new URLSearchParams(location.search);
const dateLabel=s=>s?new Date(s).toLocaleDateString(undefined,{year:"numeric",month:"short"}):"";
async function directory(){
 const root=$("partnerDirectory");if(!root)return;
 const {data,error}=await db.from("partner_profiles").select("id,display_name,brand_title,slug,avatar_url,bio,niche,skills").eq("review_status","approved").eq("is_active",true).order("display_name");
 if(error){root.textContent="Partner profiles are temporarily unavailable.";return}
 if(!data.length){root.innerHTML='<p class="partner-empty">Our partner directory is being prepared. Please check back soon.</p>';return}
 root.innerHTML=data.map(p=>'<article class="partner-directory-row">'+(p.avatar_url&&safeUrl(p.avatar_url)?'<img class="partner-directory-dp" src="'+esc(safeUrl(p.avatar_url))+'" alt="'+esc(p.display_name)+'">':'<div class="partner-directory-dp partner-directory-initial">'+esc((p.display_name||"P").slice(0,1).toUpperCase())+'</div>')+'<div class="partner-directory-info"><span class="partner-tag">'+esc(p.brand_title||"PARTNER")+'</span><h2>'+esc(p.display_name)+'</h2><p>'+esc(p.niche||p.bio||"Independent creative partner.")+'</p><div class="partner-skills">'+(p.skills||[]).slice(0,5).map(x=>'<span>'+esc(x)+'</span>').join("")+'</div></div><a class="team-profile-link partner-directory-link" href="partner.html?slug='+encodeURIComponent(p.slug)+'">View Profile <span aria-hidden="true">↗</span></a></article>').join("");
}
async function profilePage(){
 const root=$("partnerProfilePublic");if(!root)return;
 const slug=params.get("slug");if(!slug){root.textContent="Partner profile not found.";return}
 const {data:p,error}=await db.from("partner_profiles").select("id,display_name,brand_title,slug,avatar_url,bio,niche,skills,portfolio_links").eq("slug",slug).eq("review_status","approved").eq("is_active",true).maybeSingle();
 if(error||!p){root.textContent="This partner profile is unavailable.";return}
 const [sr,wr]=await Promise.all([
  db.from("partner_services").select("id,title,category,description,price_label,delivery_time").eq("partner_id",p.id).eq("content_status","published").order("sort_order"),
  db.from("partner_projects").select("id,title,industry,summary,description,project_url,services_used,results,cover_image_url,featured,created_at").eq("partner_id",p.id).eq("content_status","published").order("featured",{ascending:false}).order("created_at",{ascending:false})
 ]);
 const services=sr.error?[]:sr.data||[],projects=wr.error?[]:wr.data||[];
 const links=(p.portfolio_links||[]).map(safeUrl).filter(Boolean);
 root.innerHTML=`
 <div class="partner-profile-hero"><div class="partner-avatar">${p.avatar_url&&safeUrl(p.avatar_url)?'<img src="'+esc(safeUrl(p.avatar_url))+'" alt="">':esc((p.display_name||"P").slice(0,1).toUpperCase())}</div><div><span class="partner-tag">${esc(p.brand_title)}</span><h1>${esc(p.display_name)}</h1><p class="partner-profile-bio">${esc(p.bio)}</p><p class="muted">${esc(p.niche)}</p><div class="partner-skills">${(p.skills||[]).map(s=>'<span>'+esc(s)+'</span>').join("")}</div><div class="partner-public-links">${links.map((url,i)=>'<a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">Portfolio / Website '+(i+1)+' ↗</a>').join("")}</div></div></div>
 <div class="partner-public-grid"><div class="partner-public-main">
  <section class="partner-public-section"><h2>Services</h2><div class="partner-service-grid">${services.map(s=>'<article class="partner-service-card"><span class="partner-tag">'+esc(s.category||"SERVICE")+'</span><h3>'+esc(s.title)+'</h3><p>'+esc(s.description)+'</p><div class="ps-meta">'+(s.price_label?'<span>'+esc(s.price_label)+'</span>':'')+(s.delivery_time?'<span>'+esc(s.delivery_time)+'</span>':'')+'</div></article>').join("")||'<p class="partner-empty">Services will be listed here as they are published.</p>'}</div></section>
  <section class="partner-public-section"><h2>Selected Work</h2><div class="partner-project-grid">${projects.map(w=>'<article class="partner-project-card">'+(w.cover_image_url&&safeUrl(w.cover_image_url)?'<img src="'+esc(safeUrl(w.cover_image_url))+'" alt="'+esc(w.title)+'">':'')+'<span class="partner-tag">'+esc(w.industry||"PROJECT")+'</span><h3>'+esc(w.title)+'</h3><p>'+esc(w.summary)+'</p>'+(w.description?'<p>'+esc(w.description)+'</p>':'')+(w.services_used?.length?'<div class="partner-skills">'+w.services_used.map(x=>'<span>'+esc(x)+'</span>').join("")+'</div>':'')+(w.results?'<p><strong>Outcome:</strong> '+esc(w.results)+'</p>':'')+(safeUrl(w.project_url)?'<a target="_blank" rel="noopener noreferrer" href="'+esc(safeUrl(w.project_url))+'">View project ↗</a>':'')+'</article>').join("")||'<p class="partner-empty">Portfolio case studies will appear here as they are published.</p>'}</div></section>
 </div><aside class="partner-inquiry-sticky"><section class="partner-panel"><span class="partner-tag">START A PROJECT</span><h2>Work With ${esc(p.display_name)}</h2><p>Share your project brief. Your inquiry will be sent to this partner and Ahmad WebWorks.</p><form id="partnerInquiryForm" class="project-brief-form partner-inquiry-form" novalidate><label>Your Name<input name="client_name" maxlength="120" required></label><label>Email<input name="contact_email" type="email"></label><label>Phone / WhatsApp<input name="contact_phone" maxlength="50"></label><label>Project Details<textarea name="project_details" minlength="10" maxlength="5000" required></textarea></label><button class="btn btn-primary" type="submit">Submit Project Inquiry</button><p id="partnerInquiryMsg" class="msg" role="status"></p></form></section></aside></div>`;
 root.querySelector("#partnerInquiryForm").addEventListener("submit",async e=>{
  e.preventDefault();
  const form=e.currentTarget,button=form.querySelector('button[type="submit"]'),msg=form.querySelector("#partnerInquiryMsg"),values=new FormData(form);
  const payload={partner_id:p.id,client_name:String(values.get("client_name")||"").trim(),contact_email:String(values.get("contact_email")||"").trim()||null,contact_phone:String(values.get("contact_phone")||"").trim()||null,project_details:String(values.get("project_details")||"").trim()};
  msg.textContent="";
  if(!payload.client_name||payload.client_name.length>120){msg.textContent="Please enter your name (up to 120 characters).";return;}
  if(!payload.contact_email&&!payload.contact_phone){msg.textContent="Please add an email address or phone / WhatsApp number so the partner can contact you.";return;}
  if(payload.contact_email&&!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(payload.contact_email)){msg.textContent="Please enter a valid email address.";return;}
  if(payload.project_details.length<10){msg.textContent="Please describe your project in at least 10 characters.";return;}
  if(payload.project_details.length>5000){msg.textContent="Your project brief is too long. Please keep it under 5,000 characters.";return;}
  button.disabled=true;button.textContent="Sending inquiry…";msg.textContent="Sending your inquiry securely…";
  try{
   const {error}=await db.from("partner_leads").insert(payload);
   if(error)throw error;
   form.reset();msg.textContent="Thank you! Your inquiry has been sent to the partner and Ahmad WebWorks.";
   msg.classList.add("partner-form-success");
  }catch(err){
   console.error("Partner inquiry submission failed:",err);
   msg.textContent=err?.code==="42501"||err?.status===401||err?.status===403
    ?"We couldn't submit this inquiry due to a permissions issue. Please refresh the page and try again."
    :"We couldn't send your inquiry right now. Please try again in a moment, or contact Ahmad WebWorks directly.";
   msg.classList.remove("partner-form-success");
  }finally{button.disabled=false;button.textContent="Submit Project Inquiry";}
 });
}
if($("partnerDirectory"))directory();
if($("partnerProfilePublic"))profilePage();
