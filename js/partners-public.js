import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const db=createClient("https://vxdzyfbxcorxqysvlzgn.supabase.co","sb_publishable_egeeneg2jGd6y2yotB_Bdw_FR2XMVJB");
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const safeUrl=s=>{try{const u=new URL(s);return ["https:","http:"].includes(u.protocol)?u.href:null}catch{return null}};
const params=new URLSearchParams(location.search);
async function directory(){
 const root=$("partnerDirectory");if(!root)return;
 const {data,error}=await db.from("partner_profiles").select("id,display_name,brand_title,slug,avatar_url,bio,niche,skills,portfolio_links").eq("review_status","approved").eq("is_active",true).order("display_name");
 if(error){root.textContent="Partner profiles are temporarily unavailable.";return}
 if(!data.length){root.innerHTML='<p class="partner-empty">Our partner directory is being prepared. Please check back soon.</p>';return}
 root.innerHTML=data.map(p=>`<article class="partner-card">${p.avatar_url&&safeUrl(p.avatar_url)?'<img class="partner-avatar" src="'+esc(safeUrl(p.avatar_url))+'" alt="">':'<div class="partner-avatar">'+esc((p.display_name||"P").slice(0,1).toUpperCase())+'</div>'}<span class="partner-tag">${esc(p.brand_title)}</span><h2>${esc(p.display_name)}</h2><p>${esc(p.bio||p.niche||"Independent creative partner.")}</p><div class="partner-skills">${(p.skills||[]).slice(0,6).map(s=>'<span>'+esc(s)+'</span>').join("")}</div><a class="team-profile-link" href="partner.html?slug=${encodeURIComponent(p.slug)}">View Partner Profile ↗</a></article>`).join("");
}
async function profilePage(){
 const root=$("partnerProfilePublic");if(!root)return;
 const slug=params.get("slug");if(!slug){root.textContent="Partner profile not found.";return}
 const {data:p,error}=await db.from("partner_profiles").select("id,display_name,brand_title,slug,avatar_url,bio,niche,skills,portfolio_links").eq("slug",slug).eq("review_status","approved").eq("is_active",true).maybeSingle();
 if(error||!p){root.textContent="This partner profile is unavailable.";return}
 const links=(p.portfolio_links||[]).map(url=>safeUrl(url)).filter(Boolean);
 root.innerHTML=`<div class="partner-profile-layout"><section class="partner-panel"><div class="partner-avatar">${p.avatar_url&&safeUrl(p.avatar_url)?'<img class="partner-avatar" src="'+esc(safeUrl(p.avatar_url))+'" alt="">':esc((p.display_name||"P").slice(0,1).toUpperCase())}</div><span class="partner-tag">${esc(p.brand_title)}</span><h1>${esc(p.display_name)}</h1><p>${esc(p.bio)}</p><p class="muted">${esc(p.niche)}</p><div class="partner-skills">${(p.skills||[]).map(s=>'<span>'+esc(s)+'</span>').join("")}</div><div>${links.map((url,i)=>'<p><a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">Portfolio link '+(i+1)+' ↗</a></p>').join("")}</div></section><section class="partner-panel"><span class="partner-tag">START A PROJECT</span><h2>Work With Us</h2><p>Tell us a little about your project. Your inquiry will be shared with this partner and Ahmad WebWorks.</p><form id="partnerInquiryForm"><label>Your Name<input name="client_name" maxlength="120" required></label><label>Email<input name="contact_email" type="email"></label><label>Phone / WhatsApp<input name="contact_phone" maxlength="50"></label><label>Project Details<textarea name="project_details" minlength="10" maxlength="5000" required></textarea></label><button class="btn btn-primary" type="submit">Submit Project Inquiry</button><p id="partnerInquiryMsg" class="msg" role="status"></p></form></section></div>`;
 root.querySelector("#partnerInquiryForm").addEventListener("submit",async e=>{
  e.preventDefault();const form=e.currentTarget,button=e.submitter,msg=$("partnerInquiryMsg"),v=new FormData(form);button.disabled=true;msg.textContent="Sending inquiry...";
  try{const payload={partner_id:p.id,client_name:String(v.get("client_name")||"").trim(),contact_email:String(v.get("contact_email")||"").trim()||null,contact_phone:String(v.get("contact_phone")||"").trim()||null,project_details:String(v.get("project_details")||"").trim()};if(!payload.contact_email&&!payload.contact_phone)throw new Error("Please provide an email address or phone number.");const {error}=await db.from("partner_leads").insert(payload);if(error)throw error;form.reset();msg.textContent="Thank you. Your project inquiry has been sent."; }catch(err){msg.textContent=err.message||"Could not submit your inquiry."}finally{button.disabled=false}
 });
}
if($("partnerDirectory"))directory();
if($("partnerProfilePublic"))profilePage();
