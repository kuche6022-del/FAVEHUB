import React,{useEffect,useMemo,useState} from 'react';
import {Copy,Share2,Users,CheckCircle2,Link2} from 'lucide-react';

export default function Referral({user,onNotice=()=>{}}){
 const sb=window.__favehubSupabase;
 const [count,setCount]=useState(0);
 const [loading,setLoading]=useState(true);
 const [copied,setCopied]=useState(false);
 const code=user?.id||'';
 const link=useMemo(()=>code?window.location.origin+'/?ref='+encodeURIComponent(code):'', [code]);
 useEffect(()=>{let active=true;(async()=>{if(!sb||!user){setLoading(false);return}
  const {count:total,error}=await sb.from('favehub_referrals').select('id',{count:'exact',head:true}).eq('referrer_id',user.id);
  if(active){if(error)onNotice('Referral tracking could not load: '+error.message);else setCount(total||0);setLoading(false)}
 })();return()=>{active=false}},[sb,user?.id]);
 async function copy(){try{await navigator.clipboard.writeText(link);setCopied(true);onNotice('Your invitation link has been copied.');setTimeout(()=>setCopied(false),2200)}catch{onNotice('Copy is unavailable in this browser. Please copy the link manually: '+link)}}
 async function share(){if(navigator.share){try{await navigator.share({title:'Join me on FAVEHUB',text:'Connect, share and discover great people on FAVEHUB.',url:link})}catch(e){if(e?.name!=='AbortError')onNotice('Sharing was not completed.')}}else copy()}
 if(!user)return <section className="referral-page"><div className="referral-hero"><Users size={30}/><h2>Invite your people to FAVEHUB</h2><p>Sign in to get your personal invitation link and see who joins through it.</p></div></section>;
 return <section className="referral-page">
  <div className="referral-hero"><div className="referral-icon"><Users size={28}/></div><span className="referral-kicker">GROW THE COMMUNITY</span><h2>Your people make FAVEHUB better.</h2><p>Invite friends, creators and family. Every person who joins through your link helps grow our community.</p>
   <div className="referral-link"><Link2 size={18}/><span>{link}</span><button onClick={copy} aria-label="Copy invitation link">{copied?<CheckCircle2 size={19}/>:<Copy size={19}/>}</button></div>
   <div className="referral-actions"><button className="primary" onClick={share}><Share2 size={17}/> Share invitation</button><button className="secondary" onClick={copy}><Copy size={17}/> Copy link</button></div>
  </div>
  <div className="referral-stats"><div><Users size={22}/><strong>{loading?'…':count}</strong><span>Members joined through your link</span></div></div>
  <div className="referral-how"><h3>How it works</h3><ol><li><b>Share your link</b><span>Send it to friends on WhatsApp, Instagram, Facebook or anywhere you connect.</span></li><li><b>Your friend signs up</b><span>They create a FAVEHUB account using your invitation link.</span></li><li><b>Your invite is counted</b><span>One account can be counted once. Self-referrals are ignored.</span></li></ol></div>
  <p className="referral-note">This currently tracks invitations only. No cash reward or points are promised.</p>
 </section>
}