/* Frontend SPA script — improved UI + optional backend integration.
   To connect to backend set USE_BACKEND = true and API_BASE to your server URL (e.g. http://localhost:4000/api)
*/
const USE_BACKEND = true; // set to false to use localStorage only
const API_BASE = 'http://localhost:5000/api';
 // when running backend locally, proxy or serve frontend so same origin OR update to full URL

// helpers
const $ = (s, ctx=document) => ctx.querySelector(s);
const $$ = (s, ctx=document) => Array.from(ctx.querySelectorAll(s));
const fmtINR = n => '₹' + Number(n||0).toLocaleString('en-IN');
const store = {
  get(k, fallback){ try{ return JSON.parse(localStorage.getItem(k)) ?? fallback }catch{return fallback} },
  set(k,v){ localStorage.setItem(k, JSON.stringify(v)) }
};

document.querySelectorAll('.nav-link').forEach(btn=> btn.addEventListener('click', ()=> showPage(btn.dataset.page)));
document.querySelectorAll('.pill').forEach(p=> p.addEventListener('click', ()=> showPage(p.dataset.page)));
function showPage(id){ $$('.page').forEach(p=>p.classList.remove('active')); $('#'+id).classList.add('active'); $$('.nav-link').forEach(n=> n.classList.toggle('active', n.dataset.page===id)); if(id==='dashboard') updateStats(); } // <-- FIX: Changed 'about' to 'dashboard'
$('#year').textContent = new Date().getFullYear();

// Verse rotation local fallback
const VERSES = [
  { text: 'The Lord is my shepherd; I shall not want.', ref: 'Psalm 23:1' },
  { text: 'I can do all things through Christ who strengthens me.', ref: 'Philippians 4:13' },
  { text: 'For God so loved the world that he gave his only Son.', ref: 'John 3:16' },
  { text: 'Be strong and courageous. Do not be afraid; for the Lord your God is with you.', ref: 'Joshua 1:9' },
  { text: 'The joy of the Lord is your strength.', ref: 'Nehemiah 8:10' },
  { text: 'Cast all your anxiety on him because he cares for you.', ref: '1 Peter 5:7' }
];
function loadVerse(v){ const idx = Number(store.get('verseIndex',0)); const verse = VERSES[idx % VERSES.length]; $('#dailyVerse .verse-text').textContent = '“'+verse.text+'”'; $('#dailyVerse .verse-ref').textContent = '— '+verse.ref; }
function nextVerse(){ store.set('verseIndex', Number(store.get('verseIndex',0))+1); loadVerse(); }
$('#newVerseBtn').addEventListener('click', nextVerse);
loadVerse();

/* Unified fetch helper: if USE_BACKEND=true it will call API; on failure it falls back to local actions */
async function apiFetch(path, opts={}){
  if(!USE_BACKEND) throw new Error('backend disabled');
  const url = (API_BASE + path);
  try{
    const res = await fetch(url, { headers: {'Content-Type':'application/json'}, ...opts });
    if(!res.ok) throw new Error(await res.text());
    return await res.json();
  }catch(err){
    console.warn('API call failed:', err.message);
    throw err;
  }
}

// Notices
const notices = store.get('notices', ['Youth Service this Saturday at 5:00 PM','Women’s Prayer on Sunday 4:00 PM']);
function renderNotices(){ const ul = $('#noticeList'); ul.innerHTML=''; notices.forEach((n,i)=>{ const li=document.createElement('li'); li.innerHTML=`<span>${n}</span><button class="btn small ghost" data-i="${i}">Remove</button>`; ul.appendChild(li); }); $$('#noticeList button').forEach(b=> b.onclick=()=>{ notices.splice(Number(b.dataset.i),1); store.set('notices', notices); renderNotices(); }); }
$('#addNoticeBtn').addEventListener('click', ()=>{ const v = $('#noticeInput').value.trim(); if(!v) return; notices.unshift(v); store.set('notices', notices); $('#noticeInput').value=''; renderNotices(); });
renderNotices();

// Events (try backend else local)
let events = store.get('events', []);
async function loadEvents(){ if(USE_BACKEND){ try{ events = await apiFetch('/events'); }catch{ events = store.get('events', events); } } renderEvents(); }
function renderEvents(){ const list = $('#eventList'); list.innerHTML=''; const upcoming = events.map(e=>({...e, t:new Date(e.datetime)})).filter(e=>e.t>=new Date()).sort((a,b)=>a.t-b.t); upcoming.forEach((e,i)=>{ const card=document.createElement('div'); card.className='event-card'; card.innerHTML=`<div class="event-top"><strong>${e.name}</strong><span class="badge">${new Date(e.datetime).toLocaleDateString()} • ${new Date(e.datetime).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</span></div><div class="meta">📍 ${e.location||''}</div><div class="row gap mt"><button class="btn small ghost" data-del="${i}">Delete</button></div>`; list.appendChild(card); }); $('#statEvents').textContent = upcoming.length; const rec = $('#recurringList'); rec.innerHTML=''; const recurring = [ {name:'Sunday Service', schedule:'Every Sunday • 10:00 AM'}, {name:'Youth Meeting', schedule:'Every Saturday • 5:00 PM'}, {name:'Children Service', schedule:'Every Sunday • 9:00 AM'}, {name:'Women’s Prayer', schedule:'Every Sunday • 4:00 PM'} ]; recurring.forEach(r=>{ const d=document.createElement('div'); d.className='event-card'; d.innerHTML=`<strong>${r.name}</strong><div class="meta">${r.schedule}</div>`; rec.appendChild(d); }); $$('#eventList .btn[data-del]').forEach(b=> b.onclick=async ()=>{ const idx = Number(b.dataset.del); const toRemove = upcoming[idx]; if(USE_BACKEND){ try{ await apiFetch('/events/'+toRemove._id, {method:'DELETE'}); await loadEvents(); return; }catch{} } const origIdx = events.findIndex(ev=>ev.name===toRemove.name && ev.datetime===toRemove.datetime); if(origIdx>-1){ events.splice(origIdx,1); store.set('events', events); renderEvents(); } }); }
$('#addEventBtn').addEventListener('click', async ()=>{ const name = $('#evName').value.trim(); const datetime = $('#evDate').value ? new Date($('#evDate').value).toISOString() : null; const location = $('#evLocation').value.trim() || 'Main Hall'; if(!name || !datetime){ alert('Please provide name and date/time'); return; } const newE = {name, datetime, location}; if(USE_BACKEND){ try{ await apiFetch('/events', {method:'POST', body: JSON.stringify(newE)}); await loadEvents(); $('#evName').value=''; $('#evDate').value=''; $('#evLocation').value=''; return; }catch(err){ console.warn('Falling back to local events'); } } events.push(newE); store.set('events', events); renderEvents(); $('#evName').value=''; $('#evDate').value=''; $('#evLocation').value=''; });
$('#clearPastEventsBtn').addEventListener('click', async ()=>{ if(USE_BACKEND){ try{ await apiFetch('/events/clear-past', {method:'POST'}); await loadEvents(); return; }catch{} } const now=new Date(); for(let i=events.length-1;i>=0;i--){ if(new Date(events[i].datetime) < now) events.splice(i,1); } store.set('events', events); renderEvents(); });
loadEvents();

// Offerings
let offerings = store.get('offerings', []);
async function loadOfferings(){ if(USE_BACKEND){ try{ offerings = await apiFetch('/offerings'); }catch{ offerings = store.get('offerings', offerings); } } renderOfferings(); }
function renderOfferings(){ const tbody = $('#offerTable tbody'); tbody.innerHTML=''; let total=0; offerings.forEach((o,i)=>{ total += Number(o.amount)||0; const tr=document.createElement('tr'); tr.innerHTML=`<td>${i+1}</td><td>${o.name}</td><td>${o.category}</td><td>${fmtINR(o.amount)}</td><td>${new Date(o.date).toLocaleString()}</td><td><button class="btn small ghost" data-i="${i}">Delete</button></td>`; tbody.appendChild(tr); }); $('#offerCount').textContent = offerings.length; $('#offerTotal').textContent = fmtINR(total); store.set('offerings', offerings); }
$('#addOfferingBtn').addEventListener('click', async ()=>{ const name = $('#memName').value.trim(); const amount = Number($('#memAmount').value); const category = $('#memCategory').value; if(!name || !amount){ alert('Please provide name and amount'); return; } const o = { name, amount, category, date: new Date().toISOString() }; if(USE_BACKEND){ try{ await apiFetch('/offerings', {method:'POST', body: JSON.stringify(o)}); await loadOfferings(); $('#memName').value=''; $('#memAmount').value=''; return; }catch{} } offerings.push(o); store.set('offerings', offerings); renderOfferings(); $('#memName').value=''; $('#memAmount').value=''; });
// V-- FIX: Corrected offering deletion logic
$('#offerTable').addEventListener('click', async (e)=>{
    const b = e.target.closest('button[data-i]');
    if(!b) return;
    const i = Number(b.dataset.i);
    if(USE_BACKEND){
        try{
            const id = offerings[i]._id;
            if (!id) throw new Error('Cannot delete a local-only item from server.');
            await apiFetch('/offerings/'+id, {method:'DELETE'});
            await loadOfferings();
            return;
        }catch(err){
            console.warn('Backend delete failed, removing locally.', err.message);
            offerings.splice(i,1);
            renderOfferings();
        }
    } else {
        offerings.splice(i,1);
        renderOfferings();
    }
});
// A-- FIX End
$('#clearOfferingsBtn').addEventListener('click', async ()=>{ if(confirm('Clear all offerings?')){ if(USE_BACKEND){ try{ await apiFetch('/offerings/clear', {method:'POST'}); await loadOfferings(); return; }catch{} } offerings.length=0; renderOfferings(); } });
$('#exportCsvBtn').addEventListener('click', ()=>{ const headers=['Name','Category','Amount','Date']; const rows = offerings.map(o=>[o.name,o.category,o.amount,o.date]); const csv = [headers.join(','), ...rows.map(r=>r.join(','))].join('\n'); const blob = new Blob([csv], {type:'text/csv'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='offerings.csv'; a.click(); URL.revokeObjectURL(url); });
$('#importCsvInput').addEventListener('change', async (e)=>{ const file = e.target.files[0]; if(!file) return; const text = await file.text(); const lines = text.trim().split(/\r?\n/); const [h, ...rows] = lines; rows.forEach(line=>{ const [name, category, amount, date] = line.split(','); if(name && amount){ offerings.push({ name, category:category||'General', amount:Number(amount), date: date||new Date().toISOString() }); } }); renderOfferings(); e.target.value=''; });

loadOfferings();

// Members & Chats
let members = store.get('members', []);
let chats = store.get('chats', []);
async function loadMembersChats(){ if(USE_BACKEND){ try{ members = await apiFetch('/members'); chats = await apiFetch('/chats'); }catch{ members = store.get('members', members); chats = store.get('chats', chats); } } renderMembers(); renderChat(); }
function renderMembers(){ const list = $('#memberList'); list.innerHTML=''; members.sort((a,b)=>a.name.localeCompare(b.name)); members.forEach((m,i)=>{ const nextB = nextBirthday(new Date(m.birthday)); const daysLeft = Math.ceil((nextB - new Date())/(1000*60*60*24)); const card = document.createElement('div'); card.className='member-card'; card.innerHTML=`<div class="event-top"><strong>${m.name}</strong><span class="badge">${new Date(m.birthday).toLocaleDateString()}</span></div><div class="meta">Next birthday: ${nextB.toLocaleDateString()} • in ${daysLeft} day(s)</div>${m.phone?`<div class="meta">📞 ${m.phone}</div>`:''}<div class="row gap mt"><button class="btn small" data-wish="${i}">Wish</button><button class="btn small ghost" data-del="${i}">Delete</button></div>`; list.appendChild(card); }); store.set('members', members); $('#statMembers').textContent = members.length; }
function nextBirthday(dob){ const now = new Date(); const next = new Date(now.getFullYear(), dob.getMonth(), dob.getDate()); if(next < new Date(now.toDateString())) next.setFullYear(now.getFullYear()+1); return next; }
$('#addMemberBtn').addEventListener('click', async ()=>{ const name=$('#mName').value.trim(); const birthday=$('#mBirthday').value; const phone=$('#mPhone').value.trim(); if(!name||!birthday){ alert('Please provide name and birthday'); return; } const mem={name,birthday,phone}; if(USE_BACKEND){ try{ await apiFetch('/members',{method:'POST', body:JSON.stringify(mem)}); await loadMembersChats(); $('#mName').value=''; $('#mBirthday').value=''; $('#mPhone').value=''; return; }catch{} } members.push(mem); store.set('members', members); renderMembers(); $('#mName').value=''; $('#mBirthday').value=''; $('#mPhone').value=''; });
// V-- FIX: Corrected member deletion logic
$('#memberList').addEventListener('click', async (e)=>{
    const wishBtn = e.target.closest('button[data-wish]');
    const delBtn = e.target.closest('button[data-del]');
    if(wishBtn){
        const m = members[Number(wishBtn.dataset.wish)];
        const msg = `🎉 Happy Birthday ${m.name}! May God bless you richly.`;
        if(USE_BACKEND){
            try{
                await apiFetch('/chats',{method:'POST', body:JSON.stringify({text:msg})});
                await loadMembersChats();
                return;
            }catch{}
        }
        chats.push({text:msg, date: new Date().toISOString()});
        renderChat();
    }
    if(delBtn){
        const i = Number(delBtn.dataset.del);
        const memberToDelete = members[i];
        if (USE_BACKEND) {
            try {
                if (!memberToDelete._id) throw new Error('Local-only member.');
                await apiFetch('/members/' + memberToDelete._id, { method: 'DELETE' });
                await loadMembersChats();
                return;
            } catch (err) {
                console.warn('Backend member delete failed, removing locally.', err.message);
                members.splice(i, 1);
                renderMembers();
            }
        } else {
            members.splice(i, 1);
            renderMembers();
        }
    }
});
// A-- FIX End
function renderChat(){ const box = $('#chatBox'); box.innerHTML=''; chats.sort((a,b)=> new Date(a.date)-new Date(b.date)); chats.forEach(c=>{ const div=document.createElement('div'); div.className='chat-msg'; const dt=new Date(c.date).toLocaleString(); div.innerHTML=`<div>${c.text}</div><div class="meta">${dt}</div>`; box.appendChild(div); }); box.scrollTop = box.scrollHeight; store.set('chats', chats); }
$('#sendChatBtn').addEventListener('click', async ()=>{ const t = $('#chatText').value.trim(); if(!t) return; if(USE_BACKEND){ try{ await apiFetch('/chats',{method:'POST', body:JSON.stringify({text:t})}); await loadMembersChats(); $('#chatText').value=''; return; }catch{} } chats.push({text:t, date:new Date().toISOString()}); $('#chatText').value=''; renderChat(); });

loadMembersChats();

// Contacts & Queries
let contacts = store.get('contacts', []);
let queries = store.get('queries', []);
async function loadContactsQueries(){ if(USE_BACKEND){ try{ contacts = await apiFetch('/contacts'); queries = await apiFetch('/queries'); }catch{ contacts = store.get('contacts', contacts); queries = store.get('queries', queries); } } renderContacts(); renderQueries(); }
function renderContacts(){ const list = $('#contactList'); list.innerHTML=''; contacts.forEach((c,i)=>{ const card=document.createElement('div'); card.className='contact-card'; card.innerHTML=`<strong>${c.name}</strong> • <em>${c.role}</em><div class="meta">📞 ${c.phone}</div><div class="row gap mt"><button class="btn small ghost" data-delc="${i}">Delete</button></div>`; list.appendChild(card); }); store.set('contacts', contacts); }
$('#addContactBtn').addEventListener('click', async ()=>{ const name=$('#cName').value.trim(); const role=$('#cRole').value.trim(); const phone=$('#cPhone').value.trim(); if(!name||!role||!phone){ alert('Please fill all contact fields'); return; } const c={name,role,phone}; if(USE_BACKEND){ try{ await apiFetch('/contacts',{method:'POST', body:JSON.stringify(c)}); await loadContactsQueries(); $('#cName').value=''; $('#cRole').value=''; $('#cPhone').value=''; return; }catch{} } contacts.push(c); store.set('contacts', contacts); renderContacts(); $('#cName').value=''; $('#cRole').value=''; $('#cPhone').value=''; });
$('#contactList').addEventListener('click', async (e)=>{ const del = e.target.closest('button[data-delc]'); if(!del) return; const i = Number(del.dataset.delc); if(USE_BACKEND){ try{ const id = contacts[i]._id; await apiFetch('/contacts/'+id, {method:'DELETE'}); await loadContactsQueries(); return; }catch{} } contacts.splice(i,1); renderContacts(); });

function renderQueries(){ const tbody = $('#queryTable tbody'); tbody.innerHTML=''; queries.forEach((q,i)=>{ const tr=document.createElement('tr'); tr.innerHTML=`<td>${i+1}</td><td>${q.name}</td><td>${q.email}</td><td>${q.message}</td><td>${new Date(q.date).toLocaleString()}</td>`; tbody.appendChild(tr); }); store.set('queries', queries); }
$('#sendQueryBtn').addEventListener('click', async ()=>{ const name=$('#qName').value.trim(); const email=$('#qEmail').value.trim(); const message=$('#qMessage').value.trim(); if(!name||!email||!message){ alert('Please fill all query fields'); return; } const q = {name,email,message,date:new Date().toISOString()}; if(USE_BACKEND){ try{ await apiFetch('/queries',{method:'POST', body:JSON.stringify(q)}); await loadContactsQueries(); $('#qName').value=''; $('#qEmail').value=''; $('#qMessage').value=''; return; }catch{} } queries.unshift(q); renderQueries(); $('#qName').value=''; $('#qEmail').value=''; $('#qMessage').value=''; });
$('#clearQueriesBtn').addEventListener('click', async ()=>{ if(confirm('Clear all queries?')){ if(USE_BACKEND){ try{ await apiFetch('/queries/clear',{method:'POST'}); await loadContactsQueries(); return; }catch{} } queries.length=0; renderQueries(); } });

loadContactsQueries();

function updateStats(){ $('#statMembers').textContent = (members||[]).length; const upcoming = (events||[]).filter(e=> new Date(e.datetime) >= new Date()).length; $('#statEvents').textContent = upcoming; }