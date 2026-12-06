import React,{useCallback,useEffect,useRef,useState} from 'react';
import {MessageCircle,Search,Send,ArrowLeft,UserRound} from 'lucide-react';

export default function Messages({user,onNotice}){
 const [term,setTerm]=useState('');
 const [results,setResults]=useState([]);
 const [threads,setThreads]=useState([]);
 const [selected,setSelected]=useState(null);
 const [messages,setMessages]=useState([]);
 const [draft,setDraft]=useState('');
 const [busy,setBusy]=useState(false);
 const bottom=useRef(null);
 const sb=window.__favehubSupabase;

 const loadThreads=useCallback(async()=>{
  if(!user||!sb)return;
  const {data,error}=await sb.from('favehub_conversations').select('*').or('member_one.eq.'+user.id+',member_two.eq.'+user.id).order('created_at',{ascending:false});
  if(error){onNotice('Could not load messages: '+error.message);return}
  if(!data?.length){setThreads([]);return}
  const ids=[...new Set(data.flatMap(t=>[t.member_one,t.member_two]).filter(id=>id!==user.id))];
  const {data:profiles}=await sb.from('favehub_profiles').select('id,username,display_name,avatar_url').in('id',ids);
  const byId=Object.fromEntries((profiles||[]).map(p=>[p.id,p]));
  setThreads(data.map(t=>({...t,person:byId[t.member_one===user.id?t.member_two:t.member_one]||{display_name:'FAVEHUB member'}})));
 },[user?.id,sb,onNotice]);

 useEffect(()=>{loadThreads()},[loadThreads]);
 useEffect(()=>{bottom.current?.scrollIntoView({behavior:'smooth'})},[messages]);

 async function searchPeople(e){
  e?.preventDefault();
  if(!user||!sb)return;
  const q=term.trim().replace(/^@/,'');
  if(q.length<2){onNotice('Enter at least 2 characters of a username.');return}
  setBusy(true);
  const {data,error}=await sb.from('favehub_profiles').select('id,username,display_name,avatar_url,bio').ilike('username','%'+q+'%').neq('id',user.id).limit(12);
  setBusy(false);
  if(error){onNotice('Member search failed: '+error.message);return}
  setResults(data||[]);
  if(!data?.length)onNotice('No members found. Ask them to create a FAVEHUB profile first.');
 }
 async function startChat(person){
  const [member_one,member_two]=[user.id,person.id].sort();
  setBusy(true);
  let {data,error}=await sb.from('favehub_conversations').select('*').eq('member_one',member_one).eq('member_two',member_two).maybeSingle();
  if(!data&&!error){const created=await sb.from('favehub_conversations').insert({member_one,member_two}).select().single();data=created.data;error=created.error;if(error?.code==='23505'){const existing=await sb.from('favehub_conversations').select('*').eq('member_one',member_one).eq('member_two',member_two).maybeSingle();data=existing.data;error=existing.error}}
  setBusy(false);
  if(error){onNotice('Could not open conversation: '+error.message);return}
  const thread={...data,person};
  setSelected(thread);setResults([]);setTerm('');
  await loadThreads();
 }
 useEffect(()=>{
  if(!selected||!sb)return;
  let active=true;
  setMessages([]);
  sb.from('favehub_messages').select('*').eq('conversation_id',selected.id).order('created_at',{ascending:true}).limit(200).then(({data,error})=>{
   if(!active)return;
   if(error)onNotice('Could not load conversation: '+error.message);
   else setMessages(data||[]);
  });
  const channel=sb.channel('favehub-messages-'+selected.id).on('postgres_changes',{event:'INSERT',schema:'public',table:'favehub_messages',filter:'conversation_id=eq.'+selected.id},payload=>{
   setMessages(prev=>prev.some(m=>m.id===payload.new.id)?prev:[...prev,payload.new]);
  }).subscribe();
  return()=>{active=false;sb.removeChannel(channel)};
 },[selected?.id,sb,onNotice]);
 async function send(e){
  e.preventDefault();
  const body=draft.trim();
  if(!body||!selected||!user)return;
  setBusy(true);
  const {data,error}=await sb.from('favehub_messages').insert({conversation_id:selected.id,sender_id:user.id,body}).select().single();
  setBusy(false);
  if(error){onNotice('Message was not sent: '+error.message);return}
  setMessages(prev=>prev.some(m=>m.id===data.id)?prev:[...prev,data]);
  setDraft('');
 }
 if(!user)return <section className="messages-panel"><MessageCircle/><h2>Sign in to use messages</h2><p>Connect privately with other FAVEHUB members.</p></section>;
 return <section className="messages-panel">
  <div className="messages-head"><div><h2>Messages</h2><p>Private conversations with FAVEHUB members</p></div></div>
  <form className="member-search" onSubmit={searchPeople}><Search size={17}/><input value={term} onChange={e=>setTerm(e.target.value)} placeholder="Find a member by username"/><button className="primary" disabled={busy}>{busy?'Please wait':'Search'}</button></form>
  {results.length>0&&<div className="member-results">{results.map(p=><button key={p.id} onClick={()=>startChat(p)} disabled={busy}><span className="mini-avatar">{p.avatar_url?<img src={p.avatar_url} alt=""/>:<UserRound/>}</span><span><b>{p.display_name||'FAVEHUB member'}</b><small>@{p.username||'member'}</small></span><strong>Message</strong></button>)}</div>}
  <div className="messages-layout">
   <aside className={'thread-list '+(selected?'thread-hidden':'')}>{threads.length?threads.map(t=><button key={t.id} className={selected?.id===t.id?'selected':''} onClick={()=>setSelected(t)}><span className="mini-avatar">{t.person.avatar_url?<img src={t.person.avatar_url} alt=""/>:<UserRound/>}</span><span><b>{t.person.display_name||'FAVEHUB member'}</b><small>@{t.person.username||'member'}</small></span></button>):<p className="messages-empty">No conversations yet. Search for a member above to start one.</p>}</aside>
   <div className={'chat-window '+(!selected?'chat-empty':'')}>
    {selected?<><div className="chat-top"><button className="back-chat" onClick={()=>setSelected(null)}><ArrowLeft/></button><span className="mini-avatar">{selected.person.avatar_url?<img src={selected.person.avatar_url} alt=""/>:<UserRound/>}</span><div><b>{selected.person.display_name||'FAVEHUB member'}</b><small>@{selected.person.username||'member'}</small></div></div>
     <div className="chat-messages">{messages.map(m=><div key={m.id} className={'chat-bubble '+(m.sender_id===user.id?'mine':'theirs')}><p>{m.body}</p><small>{new Date(m.created_at).toLocaleString()}</small></div>)}{!messages.length&&<p className="messages-empty">This is the beginning of your conversation.</p>}<div ref={bottom}/></div>
     <form className="chat-compose" onSubmit={send}><input value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Write a message..." maxLength={5000}/><button className="primary" disabled={busy||!draft.trim()}><Send size={16}/></button></form>
    </>:<div className="chat-placeholder"><MessageCircle/><h3>Your conversations</h3><p>Choose a member or start a new conversation.</p></div>}
   </div>
  </div>
 </section>
}