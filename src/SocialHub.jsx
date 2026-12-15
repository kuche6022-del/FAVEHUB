import React,{useEffect,useMemo,useState} from 'react';
import {Image,Video,Heart,MessageCircle,Share2,Send,Users,Bell,Plus,Trash2,Flag,UserPlus,UserCheck,Phone,Play,Clock,Search,X,Ban,Bookmark,BookmarkCheck} from 'lucide-react';

const client=()=>window.__favehubSupabase;
const initials=(s='F')=>s.trim().slice(0,1).toUpperCase()||'F';
const stamp=(s)=>new Date(s).toLocaleString();

function PostMedia({post,className='post-media'}){
 const videoRef=React.useRef(null),audioRef=React.useRef(null);
 const hasMusic=!!post.music_url;
 const syncAudio=()=>{const a=audioRef.current,v=videoRef.current;if(a&&v&&Math.abs(a.currentTime-v.currentTime)>0.35)a.currentTime=v.currentTime};
 return <div className="post-media-with-soundtrack">
  {post.media_type==='video'?<video ref={videoRef} className={className} src={post.media_url} controls playsInline preload="metadata" muted={hasMusic} onPlay={()=>{if(audioRef.current){audioRef.current.currentTime=videoRef.current?.currentTime||0;audioRef.current.play().catch(()=>{});}}} onPause={()=>audioRef.current?.pause()} onSeeking={syncAudio} onTimeUpdate={syncAudio}/>:<img className={className} src={post.media_url} alt="Post media" loading="lazy"/>}
  {hasMusic&&<div className="post-music-player"><div className="post-music-label"><span>♫</span><div><b>{post.music_title||'Added soundtrack'}</b><small>{post.media_type==='video'?'Soundtrack · synced with video':'Soundtrack for this photo'}</small></div></div><audio ref={audioRef} controls preload="none" src={post.music_url} onPlay={()=>{if(videoRef.current&&videoRef.current.paused)videoRef.current.play().catch(()=>{});}} onPause={()=>{if(videoRef.current&&!videoRef.current.paused)videoRef.current.pause();}}>Your browser does not support audio playback.</audio></div>}
 </div>;
}


export default function SocialHub({user,onlineUsers=[],mode='Home',onNotice=()=>{},search='',onOpenMessages=()=>{},onStartCall=()=>{}}){
 const sb=client();
 const [view,setView]=useState(mode==='Explore'?'Explore':'Home');
 const [posts,setPosts]=useState([]);
 const [profiles,setProfiles]=useState([]);
 const [friendRows,setFriendRows]=useState([]);
 const [friendPage,setFriendPage]=useState(0);
 const [friendHasMore,setFriendHasMore]=useState(true);
 const [friendQuery,setFriendQuery]=useState('');
 const [friendBusy,setFriendBusy]=useState(false);
 const [likes,setLikes]=useState([]);
 const [savedIds,setSavedIds]=useState([]);
 const [comments,setComments]=useState({});
 const [commentDraft,setCommentDraft]=useState({});
 const [expanded,setExpanded]=useState({});
 const [draft,setDraft]=useState('');
 const [file,setFile]=useState(null);
 const [musicFile,setMusicFile]=useState(null);
 const [busy,setBusy]=useState(false);
 const [query,setQuery]=useState('');
 const [activeTopic,setActiveTopic]=useState('');
 const [notifications,setNotifications]=useState([]);
 const [communityUpdates,setCommunityUpdates]=useState([]);
 const [communityUnread,setCommunityUnread]=useState(0);
 const [announcementTitle,setAnnouncementTitle]=useState('');
 const [announcementBody,setAnnouncementBody]=useState('');
 const [announcementBusy,setAnnouncementBusy]=useState(false);
 const [showNotifications,setShowNotifications]=useState(false);
 const [stories,setStories]=useState([]);
 const [storyDraft,setStoryDraft]=useState('');
 const [storyFile,setStoryFile]=useState(null);
 const [following,setFollowing]=useState([]);
 const [blocked,setBlocked]=useState([]);
 const [showPeople,setShowPeople]=useState(false);
 const [activeStory,setActiveStory]=useState(null);
 const [isModerator,setIsModerator]=useState(false);const [selectedProfile,setSelectedProfile]=useState(null);const [profilePosts,setProfilePosts]=useState([]);const [profileStats,setProfileStats]=useState({followers:0,following:0,posts:0});const [profileLoading,setProfileLoading]=useState(false);
 const [reports,setReports]=useState([]);
 const [verificationRequests,setVerificationRequests]=useState([]);

 async function load(){
  if(!sb)return;
  const {data,error}=await sb.from('favehub_posts').select('id,user_id,content,media_url,media_type,music_url,music_title,created_at').order('created_at',{ascending:false}).limit(80);
  if(error){onNotice('Could not load feed: '+error.message);return}
  const rows=data||[],ids=rows.map(x=>x.id),authors=[...new Set(rows.map(x=>x.user_id))];
  const [pr,lr,cr,fr,br,sr]=await Promise.all([
   sb.from('favehub_profiles').select('id,username,display_name,avatar_url,bio').limit(150),
   ids.length?sb.from('favehub_post_likes').select('post_id,user_id').in('post_id',ids):Promise.resolve({data:[]}),
   ids.length?sb.from('favehub_comments').select('id,post_id,user_id,content,created_at').in('post_id',ids).order('created_at',{ascending:true}):Promise.resolve({data:[]}),
   user?sb.from('favehub_follows').select('following_id').eq('follower_id',user.id):Promise.resolve({data:[]}),
   user?sb.from('favehub_blocks').select('blocked_id').eq('blocker_id',user.id):Promise.resolve({data:[]}),
   sb.from('favehub_stories').select('id,user_id,content,media_url,created_at,expires_at').gt('expires_at',new Date().toISOString()).order('created_at',{ascending:false}).limit(40)
  ]);
  const pm=Object.fromEntries((pr.data||[]).map(p=>[p.id,p]));
  setProfiles(Object.values(pm));
  setPosts(rows.map(p=>({...p,author:pm[p.user_id]||{display_name:'FAVEHUB member',username:'member'},likes:(lr.data||[]).filter(l=>l.post_id===p.id).length,commentCount:(cr.data||[]).filter(c=>c.post_id===p.id).length})));
  setLikes(user?(lr.data||[]).filter(l=>l.user_id===user.id).map(l=>l.post_id):[]);
  if(user){const {data:savedRows,error:savedError}=await sb.from('favehub_saved_posts').select('post_id').eq('user_id',user.id);if(savedError)onNotice('Saved Posts could not load: '+savedError.message);setSavedIds((savedRows||[]).map(x=>x.post_id));}else setSavedIds([]);
  setComments(Object.fromEntries(rows.map(p=>[p.id,(cr.data||[]).filter(c=>c.post_id===p.id).map(c=>({...c,author:pm[c.user_id]}))])));
  setFollowing((fr.data||[]).map(x=>x.following_id));
  setBlocked((br.data||[]).map(x=>x.blocked_id));
  setStories(sr.data||[]);
 }
 async function loadFriends(reset=false){
  if(!sb||friendBusy)return;
  const page=reset?0:friendPage;setFriendBusy(true);
  let req=sb.from('favehub_profiles').select('id,username,display_name,avatar_url,bio').neq('id',user?.id||'00000000-0000-0000-0000-000000000000').order('display_name',{ascending:true}).range(page*50,page*50+49);
  const q=friendQuery.trim();if(q.length>=2)req=req.or('display_name.ilike.%'+q+'%,username.ilike.%'+q+'%');
  const {data,error}=await req;setFriendBusy(false);if(error){onNotice('Could not load Find Friends: '+error.message);return}
  const rows=data||[];setFriendRows(old=>reset?rows:[...old,...rows.filter(x=>!old.some(y=>y.id===x.id))]);setFriendPage(page+1);setFriendHasMore(rows.length===50);
 }
 async function loadNotifications(){
  if(!sb||!user)return;
  const {data,error}=await sb.from('favehub_notifications').select('id,actor_id,kind,post_id,created_at,is_read').eq('user_id',user.id).order('created_at',{ascending:false}).limit(30);
  if(error){onNotice('Could not load your personal notifications: '+error.message);return}
  const ids=[...new Set((data||[]).map(n=>n.actor_id))];
  const {data:people}=ids.length?await sb.from('favehub_profiles').select('id,display_name,username,avatar_url').in('id',ids):{data:[]};
  const pm=Object.fromEntries((people||[]).map(p=>[p.id,p]));
  setNotifications((data||[]).map(n=>({...n,actor:pm[n.actor_id]||{display_name:'A member'}})));
 }
 async function loadCommunityUpdates(){
  if(!sb||!user)return;
  const {data,error}=await sb.from('favehub_community_updates').select('id,kind,actor_id,post_id,title,body,created_at').eq('kind','announcement').order('created_at',{ascending:false}).limit(50);
  if(error){onNotice('Community notifications are not ready yet: '+error.message);return}
  const ids=[...new Set((data||[]).map(n=>n.actor_id).filter(Boolean))];
  const {data:people}=ids.length?await sb.from('favehub_profiles').select('id,display_name,username,avatar_url').in('id',ids):{data:[]};
  const pm=Object.fromEntries((people||[]).map(p=>[p.id,p]));
  const mapped=(data||[]).map(n=>({...n,actor:pm[n.actor_id]||{display_name:n.kind==='announcement'?'FAVEHUB Admin':'A member'}}));
  setCommunityUpdates(mapped);
  const seenAt=Number(localStorage.getItem('favehub-community-seen-'+user.id)||0);
  setCommunityUnread(mapped.filter(n=>new Date(n.created_at).getTime()>seenAt).length);
 }
 async function publishAnnouncement(e){
  e.preventDefault();
  const title=announcementTitle.trim(),body=announcementBody.trim();
  if(!title||!body){onNotice('Enter an announcement title and message.');return}
  if(!user||!isModerator){onNotice('Only authorized FAVEHUB moderators can publish announcements.');return}
  setAnnouncementBusy(true);
  const {error}=await sb.from('favehub_community_updates').insert({kind:'announcement',actor_id:user.id,title,body});
  setAnnouncementBusy(false);
  if(error){onNotice('Announcement was not published: '+error.message);return}
  setAnnouncementTitle('');setAnnouncementBody('');
  await loadCommunityUpdates();onNotice('Your announcement is now visible to all FAVEHUB members.');
 }
 useEffect(()=>{
  load();loadNotifications();loadCommunityUpdates();
  if(!user||!sb)return;
  const personal=sb.channel('favehub-notifications-'+user.id).on('postgres_changes',{event:'INSERT',schema:'public',table:'favehub_notifications',filter:'user_id=eq.'+user.id},()=>loadNotifications()).subscribe();
  const community=sb.channel('favehub-community-updates').on('postgres_changes',{event:'INSERT',schema:'public',table:'favehub_community_updates'},()=>loadCommunityUpdates()).subscribe();
  return()=>{sb.removeChannel(personal);sb.removeChannel(community)}
 },[user?.id]);
 useEffect(()=>{setView(mode==='Explore'?'Explore':'Home')},[mode]);
 useEffect(()=>{if(view==='Find Friends'){setFriendPage(0);setFriendHasMore(true);loadFriends(true)}},[view,user?.id]);
 useEffect(()=>{let active=true;if(!user||!sb){setIsModerator(false);return}sb.from('favehub_moderators').select('user_id').eq('user_id',user.id).maybeSingle().then(({data})=>{if(active)setIsModerator(!!data)});return()=>{active=false}},[user?.id]);
 useEffect(()=>{if(view!=='Moderation'||!isModerator)return;let active=true;(async()=>{
  const [reportResult,verificationResult]=await Promise.all([
   sb.from('favehub_post_reports').select('id,reason,status,created_at,post_id,reporter_id').order('created_at',{ascending:false}).limit(100),
   sb.from('favehub_verification_requests').select('id,user_id,reason,profile_url,status,created_at').order('created_at',{ascending:false}).limit(100)
  ]);
  if(reportResult.error)onNotice('Could not load moderation reports: '+reportResult.error.message);
  else{
   const ids=[...new Set((reportResult.data||[]).map(x=>x.post_id))];
   const postsResult=ids.length?await sb.from('favehub_posts').select('id,content,user_id,media_url').in('id',ids):{data:[]};
   const byId=Object.fromEntries((postsResult.data||[]).map(p=>[p.id,p]));
   if(active)setReports((reportResult.data||[]).map(x=>({...x,post:byId[x.post_id]})));
  }
  if(verificationResult.error)onNotice('Could not load verification requests: '+verificationResult.error.message);
  else{
   const ids=[...new Set((verificationResult.data||[]).map(x=>x.user_id))];
   const profilesResult=ids.length?await sb.from('favehub_profiles').select('id,display_name,username,avatar_url').in('id',ids):{data:[]};
   const byId=Object.fromEntries((profilesResult.data||[]).map(p=>[p.id,p]));
   if(active)setVerificationRequests((verificationResult.data||[]).map(x=>({...x,profile:byId[x.user_id]||{display_name:'FAVEHUB member',username:'member'}})));
  }
 })();return()=>{active=false}},[view,isModerator]);
 async function setReportStatus(id,status){const{error}=await sb.from('favehub_post_reports').update({status}).eq('id',id);if(error){onNotice('Could not update report: '+error.message);return}setReports(old=>old.map(r=>r.id===id?{...r,status}:r));onNotice('Report status updated.');}
 async function setVerificationStatus(id,status){const reviewed_at=new Date().toISOString();const{error}=await sb.from('favehub_verification_requests').update({status,reviewer_id:user.id,reviewed_at}).eq('id',id);if(error){onNotice('Could not update verification request: '+error.message);return}setVerificationRequests(old=>old.map(r=>r.id===id?{...r,status}:r));onNotice('Verification request updated.');}
 useEffect(()=>{setQuery(search||'')},[search]);

 async function uploadAsset(asset,folder){
  if(!asset||!user)return null;
  const isImage=asset.type.startsWith('image/'),isVideo=asset.type.startsWith('video/'),isAudio=asset.type.startsWith('audio/');
  if(!isImage&&!isVideo&&!isAudio)throw new Error('Choose an image, video or audio file.');
  const max=isVideo?100*1024*1024:isAudio?15*1024*1024:10*1024*1024;
  if(asset.size>max)throw new Error(isVideo?'Video must be under 100 MB.':isAudio?'Music must be under 15 MB.':'Image must be under 10 MB.');
  const ext=(asset.name.split('.').pop()||'bin').toLowerCase().replace(/[^a-z0-9]/g,'');
  const path=user.id+'/'+folder+'/'+crypto.randomUUID()+'.'+ext;
  const {error}=await sb.storage.from('favehub-media').upload(path,asset,{upsert:false,contentType:asset.type});
  if(error)throw error;
  return sb.storage.from('favehub-media').getPublicUrl(path).data.publicUrl;
 }
 async function publish(){
  if(!user){onNotice('Sign in to publish.');return}
  if(!draft.trim()&&!file&&!musicFile){onNotice('Write something or attach a photo or video.');return}
  if(musicFile&&!file){onNotice('Choose a photo or video first, then attach its soundtrack.');return}
  setBusy(true);
  try{
   const mediaUrl=file?await uploadAsset(file,'posts'):null;
   const musicUrl=musicFile?await uploadAsset(musicFile,'music'):null;
   const {error}=await sb.from('favehub_posts').insert({user_id:user.id,content:draft.trim()||' ',media_url:mediaUrl,media_type:file?(file.type.startsWith('video/')?'video':'image'):null,music_url:musicUrl,music_title:musicFile?musicFile.name.replace(/\\.[^.]+$/,'').slice(0,160):null});
   if(error)throw error;
   setDraft('');setFile(null);setMusicFile(null);await load();onNotice('Your post is published.');
  }catch(e){onNotice(e.message||'Could not publish your post.')}finally{setBusy(false)}
 }
 async function toggleLike(p){
  if(!user){onNotice('Sign in to like posts.');return}
  const has=likes.includes(p.id);
  const res=has?await sb.from('favehub_post_likes').delete().eq('post_id',p.id).eq('user_id',user.id):await sb.from('favehub_post_likes').insert({post_id:p.id,user_id:user.id});
  if(res.error){onNotice(res.error.message);return}
  setLikes(old=>has?old.filter(x=>x!==p.id):[...old,p.id]);
  setPosts(old=>old.map(x=>x.id===p.id?{...x,likes:Math.max(0,x.likes+(has?-1:1))}:x));
 }
 async function toggleSaved(p){
  if(!user){onNotice('Sign in to save posts.');return}
  const has=savedIds.includes(p.id);
  const result=has?await sb.from('favehub_saved_posts').delete().eq('user_id',user.id).eq('post_id',p.id):await sb.from('favehub_saved_posts').insert({user_id:user.id,post_id:p.id});
  if(result.error){onNotice('Could not update Saved Posts: '+result.error.message);return}
  setSavedIds(old=>has?old.filter(id=>id!==p.id):[...old,p.id]);
  onNotice(has?'Post removed from Saved Posts.':'Post saved. Find it in Saved Posts.');
 }
 async function toggleComments(p){
  const next=!expanded[p.id];setExpanded(old=>({...old,[p.id]:next}));
  if(next&&!comments[p.id]){const {data,error}=await sb.from('favehub_comments').select('id,post_id,user_id,content,created_at').eq('post_id',p.id).order('created_at');if(!error)setComments(old=>({...old,[p.id]:data||[]}))}
 }
 async function sendComment(p){
  const content=(commentDraft[p.id]||'').trim();if(!content)return;
  if(!user){onNotice('Sign in to comment.');return}
  const {error}=await sb.from('favehub_comments').insert({post_id:p.id,user_id:user.id,content});
  if(error){onNotice(error.message);return}
  setCommentDraft(old=>({...old,[p.id]:''}));await load();
  const {data}=await sb.from('favehub_comments').select('id,post_id,user_id,content,created_at').eq('post_id',p.id).order('created_at');
  setComments(old=>({...old,[p.id]:(data||[]).map(c=>({...c,author:profiles.find(pf=>pf.id===c.user_id)}))}));setExpanded(old=>({...old,[p.id]:true}));
 }
 async function openProfile(person){if(!person?.id)return;setProfileLoading(true);setSelectedProfile({...person});const [profileResult,postsResult,followersResult,followingResult]=await Promise.all([sb.from('favehub_profiles').select('id,username,display_name,avatar_url,bio,location,website').eq('id',person.id).maybeSingle(),sb.from('favehub_posts').select('id,user_id,content,media_url,media_type,music_url,music_title,created_at').eq('user_id',person.id).order('created_at',{ascending:false}).limit(30),sb.from('favehub_follows').select('follower_id',{count:'exact',head:true}).eq('following_id',person.id),sb.from('favehub_follows').select('following_id',{count:'exact',head:true}).eq('follower_id',person.id)]);if(profileResult.error)onNotice('Could not load this profile: '+profileResult.error.message);setSelectedProfile(profileResult.data||person);setProfilePosts(postsResult.data||[]);setProfileStats({followers:followersResult.count||0,following:followingResult.count||0,posts:postsResult.data?.length||0});setProfileLoading(false)}
 async function follow(id){
  if(!user){onNotice('Sign in to follow members.');return}
  if(id===user.id)return;
  const has=following.includes(id);
  const res=has?await sb.from('favehub_follows').delete().eq('follower_id',user.id).eq('following_id',id):await sb.from('favehub_follows').insert({follower_id:user.id,following_id:id});
  if(res.error){onNotice(res.error.message);return}
  setFollowing(old=>has?old.filter(x=>x!==id):[...old,id]);if(selectedProfile?.id===id)setProfileStats(old=>({...old,followers:Math.max(0,old.followers+(has?-1:1))}));
 }
 async function publishStory(){
  if(!user){onNotice('Sign in to share a story.');return}
  if(!storyDraft.trim()&&!storyFile){onNotice('Add text or a photo/video to your story.');return}
  try{const media=storyFile?await uploadAsset(storyFile,'stories'):null;
   const {error}=await sb.from('favehub_stories').insert({user_id:user.id,content:storyDraft.trim(),media_url:media,expires_at:new Date(Date.now()+24*60*60*1000).toISOString()});
   if(error)throw error;setStoryDraft('');setStoryFile(null);await load();onNotice('Your story is live for 24 hours.');
  }catch(e){onNotice(e.message||'Could not publish story.')}
 }
 async function deletePost(p){
  if(!user||p.user_id!==user.id)return;
  if(!confirm('Delete this post?'))return;
  const {error}=await sb.from('favehub_posts').delete().eq('id',p.id).eq('user_id',user.id);
  if(error)onNotice(error.message);else{setPosts(old=>old.filter(x=>x.id!==p.id));onNotice('Post deleted.')}
 }
 async function blockMember(id){
  if(!user){onNotice('Sign in to block members.');return}
  if(!confirm('Block this member? Their posts will be hidden from your feed.'))return;
  const {error}=await sb.from('favehub_blocks').insert({blocker_id:user.id,blocked_id:id});
  if(error){onNotice(error.message);return}
  setBlocked(old=>[...old,id]);onNotice('Member blocked.');
 }
 async function reportPost(p){
  if(!user){onNotice('Sign in to report a post.');return}
  const reason=prompt('Why are you reporting this post?');
  if(!reason?.trim())return;
  const {error}=await sb.from('favehub_post_reports').insert({reporter_id:user.id,post_id:p.id,reason:reason.trim().slice(0,1000)});
  onNotice(error?error.message:'Report sent to the FAVEHUB moderation queue.');
 }
 async function markRead(){
  if(!user)return;
  const {error}=await sb.from('favehub_notifications').update({is_read:true}).eq('user_id',user.id).eq('is_read',false);
  if(!error)setNotifications(old=>old.map(n=>({...n,is_read:true})));
 }
 const trendingTopics=useMemo(()=>{const counts={};posts.forEach(p=>{const tags=(p.content||'').match(/#[\p{L}\p{N}_]{2,}/gu)||[];[...new Set(tags.map(t=>t.toLowerCase()))].forEach(tag=>{counts[tag]=(counts[tag]||0)+1})});return Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,12)},[posts]);
 const filtered=useMemo(()=>{const rows=posts.filter(p=>(view==='Reels'?p.media_type==='video':view==='Stories'?false:view==='Following'?following.includes(p.user_id):true)&&((p.content||'').toLowerCase().includes(query.toLowerCase())||(p.author?.username||'').toLowerCase().includes(query.toLowerCase())||(p.author?.display_name||'').toLowerCase().includes(query.toLowerCase()))&&(!activeTopic||view!=='Explore'||(p.content||'').toLowerCase().includes(activeTopic))&&!blocked.includes(p.user_id));return view==='Explore'?[...rows].sort((a,b)=>b.likes-a.likes||new Date(b.created_at)-new Date(a.created_at)):rows},[posts,view,query,blocked,following,activeTopic]);
 const people=profiles.filter(p=>p.id!==user?.id&&((p.username||'').toLowerCase().includes(query.toLowerCase())||(p.display_name||'').toLowerCase().includes(query.toLowerCase())));
 return <section className="socialhub">
  <div className="social-tabs">{['Home',...(isModerator?['Moderation']:[]),'Following','Explore','Find Friends','Reels','Stories'].map(v=><button key={v} className={view===v?'selected':''} onClick={()=>setView(v)}>{v}</button>)}<button className="notification-toggle" onClick={async()=>{const open=!showNotifications;setShowNotifications(open);if(open){localStorage.setItem('favehub-community-seen-'+user.id,String(Date.now()));setCommunityUnread(0);await loadNotifications();await markRead()}}}><Bell size={16}/> Notifications {(notifications.filter(n=>!n.is_read).length+communityUnread)>0&&<i>{notifications.filter(n=>!n.is_read).length+communityUnread}</i>}</button></div>
  {view==='Find Friends'&&<div className="social-panel find-friends-panel"><h3>Find Friends</h3><p>Discover people who have joined FAVEHUB, even if they have not posted yet.</p><form className="find-friends-search" onSubmit={e=>{e.preventDefault();setFriendPage(0);setFriendHasMore(true);loadFriends(true)}}><input value={friendQuery} onChange={e=>setFriendQuery(e.target.value)} placeholder="Search by name or username"/><button className="primary" disabled={friendBusy}>{friendBusy?'Searching…':'Search'}</button></form><div className="find-friends-list">{friendRows.map(p=><div className="member-row" key={p.id} onClick={()=>openProfile(p)} role="button" tabIndex={0} onKeyDown={e=>e.key==="Enter"&&openProfile(p)}><span className="mini-avatar presence-avatar">{p.avatar_url?<img src={p.avatar_url} alt=""/>:initials(p.display_name||p.username)}{onlineUsers.includes(p.id)&&<i className="online-dot" title="Online now"/>}</span><div className="member-identity"><b>{p.display_name||'FAVEHUB member'}</b><small>@{p.username||'member'} · {onlineUsers.includes(p.id)?<em className="online-label">Online now</em>:<em className="offline-label">Offline</em>}</small></div><div className="member-actions"><button onClick={e=>{e.stopPropagation();follow(p.id)}}>{following.includes(p.id)?<><UserCheck size={15}/> Following</>:<><UserPlus size={15}/> Follow</>}</button><button onClick={e=>{e.stopPropagation();onOpenMessages(p)}}><MessageCircle size={15}/> Message</button><button aria-label={'Voice call '+(p.display_name||'member')} onClick={e=>{e.stopPropagation();onStartCall(p,'voice')}}><Phone size={15}/> Voice</button><button aria-label={'Video call '+(p.display_name||'member')} onClick={e=>{e.stopPropagation();onStartCall(p,'video')}}><Video size={15}/> Video</button></div></div>)}</div>{!friendRows.length&&!friendBusy&&<p className="empty-social">No members found. Try another name or username.</p>}{friendHasMore&&<button className="primary find-more" disabled={friendBusy} onClick={()=>loadFriends(false)}>{friendBusy?'Loading…':'Load more members'}</button>}</div>}
  {showNotifications&&<div className="social-panel community-notifications"><div className="panel-title"><div><b>Notifications</b><small>Announcements for all members</small></div><button onClick={()=>setShowNotifications(false)}><X size={16}/></button></div>
   {isModerator&&<form className="announcement-composer" onSubmit={publishAnnouncement}><b>Publish an announcement</b><input value={announcementTitle} onChange={e=>setAnnouncementTitle(e.target.value)} maxLength={160} placeholder="Announcement title" required/><textarea value={announcementBody} onChange={e=>setAnnouncementBody(e.target.value)} maxLength={2000} placeholder="Write an important update for all members..." required/><button className="primary" disabled={announcementBusy}>{announcementBusy?'Publishing…':'Send to everyone'}</button></form>}
   <h4>FAVEHUB announcements</h4>{communityUpdates.length?communityUpdates.map(n=><article className={'community-update update-'+n.kind} key={'community-'+n.id}><div className="update-icon">{n.kind==='announcement'?'📢':n.kind==='post'?'✍️':n.kind==='story'?'◉':n.kind==='like'?'♥':n.kind==='comment'?'💬':'＋'}</div><div><b>{n.kind==='announcement'?'FAVEHUB announcement':n.actor.display_name}</b><p>{n.title}</p>{n.body&&<small>{n.body}</small>}<time>{stamp(n.created_at)}</time></div></article>):<p>No community updates yet.</p>}
   <h4>Your personal notifications</h4>{notifications.length?notifications.map(n=><p className="personal-notification" key={'personal-'+n.id}><b>{n.actor.display_name}</b> {n.kind==='follow'?'started following you':n.kind==='like'?'liked your post':'commented on your post'} <small>· {stamp(n.created_at)}</small></p>):<p>No personal notifications yet.</p>}
  </div>}
  <div className="social-search"><Search size={17}/><input placeholder="Search posts and members" value={query} onChange={e=>setQuery(e.target.value)}/><button onClick={()=>setShowPeople(!showPeople)}><Users size={16}/> People</button></div>
  {view==='Moderation'&&isModerator&&<div className="social-panel"><h3>Community moderation</h3><p>Review member reports and account verification requests.</p><h4>Post reports</h4>{reports.length?reports.map(r=><article className="moderation-report" key={r.id}><b>Reported post</b><p>{r.post?.content||'Post media or text is no longer available.'}</p><small>Reason: {r.reason} · {stamp(r.created_at)}</small><div className="moderation-actions"><select value={r.status} onChange={e=>setReportStatus(r.id,e.target.value)}><option value="open">Open</option><option value="reviewing">Reviewing</option><option value="resolved">Resolved</option><option value="dismissed">Dismissed</option></select></div></article>):<p>No post reports are waiting for review.</p>}<h4>Account verification requests</h4>{verificationRequests.length?verificationRequests.map(r=><article className="moderation-report" key={'verification-'+r.id}><b>{r.profile.display_name||'FAVEHUB member'} · @{r.profile.username||'member'}</b><p>{r.reason}</p>{r.profile_url&&<p><a href={r.profile_url} target="_blank" rel="noreferrer">Open submitted public profile</a></p>}<small>Submitted {stamp(r.created_at)}</small><div className="moderation-actions"><select value={r.status} onChange={e=>setVerificationStatus(r.id,e.target.value)}><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option></select></div></article>):<p>No verification requests are waiting for review.</p>}</div>}
  {view==='Stories'&&<div className="social-panel"><h3>Share a 24-hour story</h3><textarea value={storyDraft} maxLength={1500} onChange={e=>setStoryDraft(e.target.value)} placeholder="Share a quick moment..."/><label className="upload-label"><Image size={16}/> Add media<input type="file" accept="image/*,video/*" onChange={e=>setStoryFile(e.target.files?.[0]||null)}/></label>{storyFile&&<small>{storyFile.name}</small>}<button className="primary" onClick={publishStory}>Publish story</button><div className="story-grid">{stories.map(s=><article key={s.id} role="button" tabIndex={0} onClick={()=>setActiveStory(s)} onKeyDown={e=>e.key==='Enter'&&setActiveStory(s)}><b>{profiles.find(p=>p.id===s.user_id)?.display_name||'FAVEHUB member'}</b>{s.media_url&&(s.media_url.match(/\.(mp4|webm|mov)(\?|$)/i)?<video src={s.media_url} muted playsInline/>:<img src={s.media_url} alt="Story"/>)}<p>{s.content}</p><small>Expires {stamp(s.expires_at)}</small></article>)}</div></div>}
  {view!=='Stories'&&view!=='Find Friends'&&<>{view==='Home'&&<div className="social-panel composer-v2"><textarea value={draft} maxLength={5000} onChange={e=>setDraft(e.target.value)} placeholder="What's happening in your world?"/><div className="composer-tools"><label className="upload-label"><Image size={16}/> Photo/video<input type="file" accept="image/*,video/mp4,video/webm" onChange={e=>setFile(e.target.files?.[0]||null)}/></label>{file&&<small>{file.name}</small>}<label className="upload-label music-upload-label"><span>♫</span> Add soundtrack<input type="file" accept="audio/mpeg,audio/mp3,audio/mp4,audio/aac,audio/wav,audio/ogg,audio/x-m4a" onChange={e=>setMusicFile(e.target.files?.[0]||null)}/></label>{musicFile&&<small className="selected-music">♫ Soundtrack selected: {musicFile.name}</small>}<small className="composer-music-hint">Attach music to the photo or video you selected. For videos, the soundtrack plays in sync.</small><button className="primary" disabled={busy} onClick={publish}>{busy?'Publishing…':'Share post'}</button></div></div>}
   {view==='Explore'&&<div className="social-panel explore-discovery"><div className="explore-heading"><div><span>YOUR COMMUNITY, DISCOVERED</span><h3>Explore FAVEHUB</h3><p>Popular posts and conversations from across the community.</p></div><b>✦</b></div><div className="trending-topics"><div className="trending-title"><b>Trending topics</b><small>Based on hashtags in recent posts</small></div><div className="topic-chips"><button className={!activeTopic?'active':''} onClick={()=>setActiveTopic('')}>All topics</button>{trendingTopics.map(([tag,count])=><button key={tag} className={activeTopic===tag?'active':''} onClick={()=>setActiveTopic(activeTopic===tag?'':tag)}>{tag}<small>{count}</small></button>)}</div>{!trendingTopics.length&&<p className="explore-hint">Hashtags such as #FAVEHUB and #Creativity will appear here as members use them in posts.</p>}</div></div>}
   {(view==='Explore'||showPeople)&&<div className="social-panel"><h3>Discover members</h3>{people.map(p=><div className="member-row" key={p.id} onClick={()=>openProfile(p)} role="button" tabIndex={0} onKeyDown={e=>e.key==="Enter"&&openProfile(p)}><span className="mini-avatar">{p.avatar_url?<img src={p.avatar_url} alt=""/>:initials(p.display_name||p.username)}</span><div className="member-identity"><b>{p.display_name||'FAVEHUB member'}</b><small>@{p.username||'member'}</small></div><button onClick={e=>{e.stopPropagation();follow(p.id)}}>{following.includes(p.id)?<><UserCheck size={15}/> Following</>:<><UserPlus size={15}/> Follow</>}</button></div>)}</div>}
   <div className={view==='Reels'?'reels-grid':'social-feed'}>{filtered.map(p=><article className={view==='Reels'?'social-post reel-card':'social-post'} key={p.id}>
    <div className="social-post-head"><span className="mini-avatar presence-avatar">{p.author?.avatar_url?<img src={p.author.avatar_url} alt="" loading="lazy"/>:initials(p.author?.display_name||p.author?.username)}{onlineUsers.includes(p.user_id)&&<i className="online-dot" title="Online now"/>}</span><div className="post-author-link" role="button" tabIndex={0} onClick={()=>openProfile(p.author)} onKeyDown={e=>e.key==="Enter"&&openProfile(p.author)}><b>{p.author?.display_name||'FAVEHUB member'}</b><small>@{p.author?.username||'member'} · {onlineUsers.includes(p.user_id)?<em className="online-label">Online now</em>:stamp(p.created_at)}</small></div><div className="post-tools">{p.user_id===user?.id?<button className="more-post" onClick={()=>deletePost(p)} title="Delete post"><Trash2 size={16}/></button>:<><button className="more-post" onClick={()=>reportPost(p)} title="Report post"><Flag size={16}/></button><button className="more-post" onClick={()=>blockMember(p.user_id)} title="Block member"><Ban size={16}/></button></>}</div></div>
    {p.content&&p.content.trim()!==' '&&<p className="social-post-text">{p.content}</p>}
    {p.media_url&&<PostMedia post={p}/>}
    <div className="social-post-meta"><span>{p.likes} likes</span><span>{p.commentCount} comments</span></div>
    <div className="social-post-actions"><button className={likes.includes(p.id)?'is-liked':''} onClick={()=>toggleLike(p)}><Heart size={17}/> Like</button><button onClick={()=>toggleComments(p)}><MessageCircle size={17}/> Comment</button><button className={savedIds.includes(p.id)?'is-saved':''} onClick={()=>toggleSaved(p)}>{savedIds.includes(p.id)?<BookmarkCheck size={17}/>:<Bookmark size={17}/>} {savedIds.includes(p.id)?'Saved':'Save'}</button><button onClick={()=>navigator.clipboard?.writeText(location.origin+'/#post-'+p.id).then(()=>onNotice('Post link copied.')).catch(()=>onNotice('Could not copy link.'))}><Share2 size={17}/> Share</button></div>
    {expanded[p.id]&&<div className="comment-box">{(comments[p.id]||[]).map(c=><p key={c.id}><b>{c.user_id===user?.id?'You':c.author?.display_name||'FAVEHUB member'}</b> {c.content}</p>)}<div><input value={commentDraft[p.id]||''} onChange={e=>setCommentDraft(old=>({...old,[p.id]:e.target.value}))} placeholder="Write a comment..." maxLength={2000}/><button onClick={()=>sendComment(p)}><Send size={16}/></button></div></div>}
   </article>)}</div>
   {filtered.length===0&&<div className="social-panel empty-social"><h3>{view==='Reels'?'No reels yet':'Nothing to show yet'}</h3><p>{view==='Reels'?'Share a video post to start the Reels feed.':'Try another search or be the first to share something.'}</p></div>}
  </>}
 {selectedProfile&&<div className="public-profile-backdrop" role="dialog" aria-modal="true" onClick={()=>setSelectedProfile(null)}><section className="public-profile-card" onClick={e=>e.stopPropagation()}><button className="public-profile-close" onClick={()=>setSelectedProfile(null)}>×</button><div className="public-profile-cover"></div><div className="public-profile-main"><span className="public-profile-avatar">{selectedProfile.avatar_url?<img src={selectedProfile.avatar_url} alt="Profile photo"/>:initials(selectedProfile.display_name||selectedProfile.username)}</span><div className="public-profile-title"><h2>{selectedProfile.display_name||"FAVEHUB member"}</h2><p>@{selectedProfile.username||"member"}</p></div><div className="public-profile-actions">{user?.id!==selectedProfile.id&&<><button className="primary" onClick={()=>follow(selectedProfile.id)}>{following.includes(selectedProfile.id)?"Following":"Follow"}</button><button className="secondary-profile-action" onClick={()=>{setSelectedProfile(null);onOpenMessages(selectedProfile)}}>Message</button></>}</div><div className="public-profile-stats"><span><b>{profileStats.posts}</b> Posts</span><span><b>{profileStats.followers}</b> Followers</span><span><b>{profileStats.following}</b> Following</span></div>{selectedProfile.bio&&<p className="public-profile-bio">{selectedProfile.bio}</p>}{selectedProfile.location&&<p>📍 {selectedProfile.location}</p>}{selectedProfile.website&&<p>{selectedProfile.website}</p>}<h3>Posts</h3>{profileLoading?<p>Loading profile…</p>:profilePosts.length?profilePosts.map(p=><article className="public-profile-post" key={p.id}>{p.content&&<p>{p.content}</p>}{p.media_url&&<PostMedia post={p} className="public-profile-post-media"/>}<small>{stamp(p.created_at)}</small></article>):<p className="empty-social">This member has not shared any posts yet.</p>}</div></section></div>}{activeStory&&<div className="story-viewer" role="dialog" aria-modal="true" onClick={()=>setActiveStory(null)}><div className="story-viewer-card" onClick={e=>e.stopPropagation()}><button className="story-close" onClick={()=>setActiveStory(null)} aria-label="Close story">×</button>{activeStory.media_url&&(activeStory.media_url.match(/\.(mp4|webm|mov)(\?|$)/i)?<video src={activeStory.media_url} controls autoPlay playsInline/>:<img src={activeStory.media_url} alt="FAVEHUB story"/>)}<p>{activeStory.content}</p><small>Shared {stamp(activeStory.created_at)} · expires {stamp(activeStory.expires_at)}</small></div></div>}</section>
}