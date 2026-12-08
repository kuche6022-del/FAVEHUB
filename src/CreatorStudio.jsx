import React,{useEffect,useState} from 'react';
import {BarChart3,Heart,Users,FileText,TrendingUp,Lightbulb,RefreshCw} from 'lucide-react';
export default function CreatorStudio({user,onNotice=()=>{}}){
 const sb=window.__favehubSupabase;
 const [stats,setStats]=useState({posts:0,likes:0,followers:0});
 const [busy,setBusy]=useState(true);
 async function load(){if(!sb||!user){setBusy(false);return}setBusy(true);
  const [posts,followers]=await Promise.all([
   sb.from('favehub_posts').select('id',{count:'exact',head:true}).eq('user_id',user.id),
   sb.from('favehub_follows').select('follower_id',{count:'exact',head:true}).eq('following_id',user.id)
  ]);
  let likes=0;
  const mine=await sb.from('favehub_posts').select('id').eq('user_id',user.id);
  if(mine.data?.length){const ids=mine.data.map(p=>p.id);const result=await sb.from('favehub_post_likes').select('post_id',{count:'exact',head:true}).in('post_id',ids);likes=result.count||0}
  if(posts.error||followers.error||mine.error)onNotice('Some creator statistics could not load. Check the FAVEHUB social database setup.');
  setStats({posts:posts.count||0,likes,followers:followers.count||0});setBusy(false);
 }
 useEffect(()=>{load()},[user?.id]);
 if(!user)return <section className="creator-studio"><h2>Creator Studio</h2><p>Sign in to view your creator insights.</p></section>;
 return <section className="creator-studio"><div className="creator-head"><div><span>YOUR FAVEHUB PERFORMANCE</span><h2>Creator Studio</h2><p>Understand how your community is growing.</p></div><button onClick={load} disabled={busy} aria-label="Refresh insights"><RefreshCw size={17}/></button></div>
 <div className="creator-metrics"><article><FileText/><strong>{busy?'…':stats.posts}</strong><span>Posts published</span></article><article><Heart/><strong>{busy?'…':stats.likes}</strong><span>Likes received</span></article><article><Users/><strong>{busy?'…':stats.followers}</strong><span>Followers</span></article></div>
 <div className="creator-tip"><TrendingUp/><div><b>Build a community, not just a follower count</b><p>Post consistently, reply to comments, follow people with shared interests and invite your friends using your personal referral link.</p></div></div>
 <div className="creator-tip"><Lightbulb/><div><b>Creator tip</b><p>Try a mix of useful posts, behind-the-scenes updates, short videos and questions that invite people into the conversation.</p></div></div>
 </section>
}
