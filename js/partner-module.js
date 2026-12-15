export async function initPartnerWorkspace(db, user) {
  const root = document.getElementById("partnerWorkspace");
  if (!root || !user) return;
  root.innerHTML = `
    <div class="partner-workspace-head"><div><span class="portal-eyebrow">PARTNER NETWORK</span><h2>Partner Workspace</h2><p class="muted">Manage your public profile and track inquiries sent through your page.</p></div><span id="partnerProfileState" class="portal-status">Loading</span></div>
    <section class="portal-overview-panel partner-editor">
      <h3>My Public Profile</h3>
      <form id="partnerProfileForm" class="fields">
        <label>Display Name<input name="display_name" maxlength="100" required></label>
        <label>Brand Title<input name="brand_title" maxlength="120" required placeholder="e.g. Shopify Store Specialist"></label>
        <label>Profile Photo / Logo<input name="avatar" type="file" accept="image/png,image/jpeg,image/webp,image/gif"></label>
        <label>Short Bio<textarea name="bio" rows="4" maxlength="1200" required></textarea></label>
        <label>Niche / Focus<input name="niche" maxlength="160" placeholder="e.g. E-commerce, Branding"></label>
        <label>Skills (comma separated)<input name="skills" maxlength="500" placeholder="Shopify, SEO, Design"></label>
        <label>Portfolio links (one URL per line)<textarea name="portfolio_links" rows="3" placeholder="https://example.com"></textarea></label>
        <button class="btn btn-primary" type="submit">Save Profile for Review</button><p id="partnerProfileMsg" class="msg" role="status"></p>
      </form>
      <p class="muted">Every profile submission or edit returns to Pending Approval until the Founder approves it.</p>
    </section>
    <section class="portal-overview-panel"><div class="portal-overview-heading"><div><span class="portal-eyebrow">REFERRAL INBOX</span><h3>Project Inquiries</h3></div><span id="partnerLeadCount" class="portal-account-pill">0 leads</span></div><div id="partnerLeadList" class="tablewrap"></div></section>`;
  let profile = null;
  const form = root.querySelector("#partnerProfileForm");
  const status = root.querySelector("#partnerProfileState");
  const slugify = value => String(value || "").toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
  const safeUrl = value => { try { const u=new URL(value); return ["http:","https:"].includes(u.protocol)?u.href:null; } catch { return null; } };
  const load = async () => {
    const [p,l] = await Promise.all([
      db.from("partner_profiles").select("*").eq("owner_id",user.id).maybeSingle(),
      db.from("partner_leads").select("*").order("created_at",{ascending:false})
    ]);
    if (p.error) throw p.error;
    if (l.error) throw l.error;
    profile = p.data;
    status.textContent = profile ? (profile.review_status === "approved" && profile.is_active ? "Approved · Active" : profile.review_status === "approved" ? "Approved · Hidden" : profile.review_status === "rejected" ? "Rejected" : "Pending Approval") : "Profile not submitted";
    if (profile) {
      for (const key of ["display_name","brand_title","bio","niche"]) form.elements[key].value = profile[key] || "";
      form.elements.skills.value = (profile.skills || []).join(", ");
      form.elements.portfolio_links.value = (profile.portfolio_links || []).join("\n");
    }
    root.querySelector("#partnerLeadCount").textContent = l.data.length + (l.data.length === 1 ? " lead" : " leads");
    renderLeads(root.querySelector("#partnerLeadList"), l.data, db);
  };
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const button = event.submitter;
    button.disabled = true;
    const msg = root.querySelector("#partnerProfileMsg");
    msg.textContent = "Saving profile...";
    try {
      const values = new FormData(form);
      const displayName = String(values.get("display_name") || "").trim();
      const brandTitle = String(values.get("brand_title") || "").trim();
      if (displayName.length < 2 || !brandTitle) throw new Error("Enter a display name and brand title.");
      let avatarUrl = profile?.avatar_url || null;
      const image = values.get("avatar");
      if (image && image.size) {
        if (image.size > 5 * 1024 * 1024) throw new Error("Choose an image smaller than 5 MB.");
        const ext = (image.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g,"") || "jpg";
        const path = user.id + "/" + Date.now() + "." + ext;
        const upload = await db.storage.from("partner-assets").upload(path,image,{contentType:image.type,upsert:false});
        if (upload.error) throw upload.error;
        avatarUrl = db.storage.from("partner-assets").getPublicUrl(path).data.publicUrl;
      }
      const slug = profile?.slug || ((slugify(displayName) || slugify(user.email?.split("@")[0]) || "partner") + "-" + user.id.slice(0,6));
      const payload = {
        owner_id:user.id, display_name:displayName, brand_title:brandTitle, slug,
        avatar_url:avatarUrl, bio:String(values.get("bio") || "").trim(),
        niche:String(values.get("niche") || "").trim(),
        skills:String(values.get("skills") || "").split(",").map(x=>x.trim()).filter(Boolean).slice(0,20),
        portfolio_links:String(values.get("portfolio_links") || "").split(/\r?\n/).map(x=>safeUrl(x.trim())).filter(Boolean).slice(0,10)
      };
      const result = await db.from("partner_profiles").upsert(payload,{onConflict:"owner_id"}).select().single();
      if (result.error) throw result.error;
      profile = result.data;
      msg.textContent = "Profile saved. It is now Pending Approval.";
      status.textContent = "Pending Approval";
      form.elements.avatar.value = "";
    } catch(error) { msg.textContent = error.message || "Could not save profile."; }
    finally { button.disabled = false; }
  });
  await load();
}

function renderLeads(container, leads, db) {
  if (!leads.length) { container.innerHTML = '<p class="muted">No inquiries yet. New project requests will appear here.</p>'; return; }
  container.innerHTML = `<table><thead><tr><th>Client</th><th>Project</th><th>Date</th><th>Status</th></tr></thead><tbody>${leads.map(lead => `
    <tr><td><strong>${escapeHTML(lead.client_name)}</strong><br><small>${escapeHTML(lead.contact_email || lead.contact_phone || "No contact")}</small></td>
    <td>${escapeHTML(lead.project_details)}</td><td>${new Date(lead.created_at).toLocaleDateString()}</td>
    <td><select data-lead-status="${lead.id}">${["New","In Discussion","Active","Closed"].map(s=>`<option ${lead.status===s?"selected":""}>${s}</option>`).join("")}</select></td></tr>`).join("")}</tbody></table>`;
  container.querySelectorAll("[data-lead-status]").forEach(select => select.addEventListener("change", async () => {
    const {error}=await db.from("partner_leads").update({status:select.value}).eq("id",select.dataset.leadStatus);
    if(error) { alert(error.message); return; }
    select.dataset.saved = "true";
  }));
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}

export async function initPartnerAdmin(db) {
  const root = document.getElementById("partnerAdminMount");
  if (!root) return;
  if (!root.dataset.initialized) {
    root.innerHTML = `
      <div class="partner-admin-grid">
        <section class="portal-overview-panel"><span class="portal-eyebrow">ACCESS</span><h3>Invite a Partner</h3><form id="partnerInviteForm" class="fields"><label>Partner Name<input name="full_name" maxlength="100" required></label><label>Email<input name="email" type="email" required></label><button class="btn btn-primary" type="submit">Send Partner Invitation</button><p id="partnerInviteMsg" class="msg"></p></form></section>
        <section class="portal-overview-panel"><span class="portal-eyebrow">PUBLIC DIRECTORY</span><h3>Partner Profiles</h3><div id="partnerAdminProfiles"></div></section>
      </div>
      <section class="portal-overview-panel"><span class="portal-eyebrow">REFERRAL PIPELINE</span><h3>Partner Inquiries & Commission Notes</h3><div id="partnerAdminLeads" class="tablewrap"></div></section>`;
    root.dataset.initialized = "true";
    root.querySelector("#partnerInviteForm").addEventListener("submit", async event => {
      event.preventDefault();
      const form=event.currentTarget, button=event.submitter, values=new FormData(form), out=root.querySelector("#partnerInviteMsg");
      button.disabled=true; out.textContent="Sending invitation...";
      try {
        const {data,error}=await db.functions.invoke("invite-partner",{body:{action:"invite_partner",email:values.get("email"),full_name:values.get("full_name")}});
        if(error) throw error;
        if(data?.error) throw new Error(data.error);
        out.textContent=data.message || "Partner invitation sent.";
        form.reset();
        await refresh();
      } catch(error) { out.textContent=error.message || "Invitation failed."; }
      finally { button.disabled=false; }
    });
    root.addEventListener("click", async event => {
      const button=event.target.closest("[data-partner-action]");
      if(!button) return;
      const id=button.dataset.id, action=button.dataset.partnerAction;
      button.disabled=true;
      try {
        const update = action==="approve" ? {review_status:"approved",is_active:true}
          : action==="reject" ? {review_status:"rejected",is_active:false}
          : {is_active:button.dataset.active!=="true"};
        const {error}=await db.from("partner_profiles").update(update).eq("id",id);
        if(error) throw error;
        await refresh();
      } catch(error) { alert(error.message); }
      finally { button.disabled=false; }
    });
    root.addEventListener("change", async event => {
      const el=event.target.closest("[data-lead-field]");
      if(!el) return;
      const id=el.dataset.id, field=el.dataset.leadField;
      const value=el.value;
      const {error}=await db.from("partner_leads").update({[field]:value}).eq("id",id);
      if(error) alert(error.message);
    });
  }
  async function refresh() {
    const [profiles,leads]=await Promise.all([
      db.from("partner_profiles").select("*").order("created_at",{ascending:false}),
      db.from("partner_leads").select("*").order("created_at",{ascending:false})
    ]);
    if(profiles.error) throw profiles.error;
    if(leads.error) throw leads.error;
    root.querySelector("#partnerAdminProfiles").innerHTML = profiles.data.length ? profiles.data.map(p=>`
      <article class="partner-admin-card"><div><strong>${escapeHTML(p.display_name || "Unnamed Partner")}</strong><p class="muted">${escapeHTML(p.brand_title)} · ${escapeHTML(p.review_status)} · ${p.is_active?"Active":"Inactive"}</p></div>
      <div class="actions">
        <button class="act primary" data-partner-action="approve" data-id="${p.id}">Approve</button>
        <button class="act danger" data-partner-action="reject" data-id="${p.id}">Reject</button>
        <button class="act" data-partner-action="toggle" data-active="${p.is_active}" data-id="${p.id}">${p.is_active?"Hide":"Activate"}</button>
      </div></article>`).join("") : '<p class="muted">No partner profiles submitted yet.</p>';
    root.querySelector("#partnerAdminLeads").innerHTML = leads.data.length ? `<table><thead><tr><th>Partner</th><th>Client / Contact</th><th>Project</th><th>Date</th><th>Lead Status</th><th>Commission</th></tr></thead><tbody>${leads.data.map(l=>{
      const p=profiles.data.find(x=>x.id===l.partner_id);
      return `<tr><td>${escapeHTML(p?.display_name || "Partner")}</td><td><strong>${escapeHTML(l.client_name)}</strong><br><small>${escapeHTML(l.contact_email || l.contact_phone || "")}</small></td><td>${escapeHTML(l.project_details)}</td><td>${new Date(l.created_at).toLocaleDateString()}</td>
      <td><select data-lead-field="status" data-id="${l.id}">${["New","In Discussion","Active","Closed"].map(s=>`<option ${l.status===s?"selected":""}>${s}</option>`).join("")}</select></td>
      <td><select data-lead-field="commission_status" data-id="${l.id}">${["Not set","Pending","Paid"].map(s=>`<option ${l.commission_status===s?"selected":""}>${s}</option>`).join("")}</select><input aria-label="Commission note" data-lead-field="commission_note" data-id="${l.id}" value="${escapeHTML(l.commission_note || "")}" placeholder="Optional note"></td></tr>`;
    }).join("")}</tbody></table>` : '<p class="muted">No partner inquiries received yet.</p>';
  }
  await refresh();
}
