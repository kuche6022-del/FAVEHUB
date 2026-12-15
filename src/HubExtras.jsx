import React,{useEffect,useRef,useState} from 'react';
import {Users,Plus,Bookmark,Store,BadgeCheck,Clapperboard,Play,Heart,MessageCircle,Upload,Search,ExternalLink,CheckCircle2,ShoppingBag,ArrowUpRight} from 'lucide-react';
const sb=()=>window.__favehubSupabase;
const money=n=>new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN',maximumFractionDigits:0}).format(Number(n)||0);
export default function HubExtras({user,feature='Communities',onNotice=()=>{}}){
 const reelRoot=useRef(null); const db=sb(),[items,setItems]=useState([]),[mine,setMine]=useState([]),[loading,setLoading]=useState(true),[title,setTitle]=useState(''),[description,setDescription]=useState(''),[category,setCategory]=useState('General'),[price,setPrice]=useState(''),[contact,setContact]=useState(''),[file,setFile]=useState(null),[busy,setBusy]=useState(false),[query,setQuery]=useState(''),[joined,setJoined]=useState([]);
 async function load(){
  if(!db){setLoading(false);return}setLoading(true);
  if(feature==='Communities'){
   const [{data,error},{data:members}]=await Promise.all([db.from('favehub_communities').select('*').order('created_at',{ascending:false}).limit(80),user?db.from('favehub_community_members').select('community_id').eq('user_id',user.id):Promise.resolve({data:[]})]);
   if(error)onNotice('Community database setup is needed: '+error.message);setItems(data||[]);setJoined((members||[]).map(x=>x.community_id));
  }else if(feature==='Marketplace'){
   const {data,error}=await db.from('favehub_marketplace').select('*').eq('status','active').order('created_at',{ascending:false}).limit(80);if(error)onNotice('Marketplace database setup is needed: '+error.message);setItems(data||[]);
  }else if(feature==='Saved Posts'){
   if(!user){setItems([]);setLoading(false);return}
   const {data,error}=await db.from('favehub_saved_posts').select('post_id,created_at').eq('user_id',user.id).order('created_at',{ascending:false});
   if(error){onNotice('Saved Posts could not load: '+error.message);setItems([]);}else{
    const ids=(data||[]).map(x=>x.post_id).filter(Boolean);
    const [{data:posts,error:postsError},{data:profiles}]=await Promise.all([
     ids.length?db.from('favehub_posts').select('id,user_id,content,media_url,media_type,music_url,music_title,created_at').in('id',ids):Promise.resolve({data:[]}),
     ids.length?db.from('favehub_profiles').select('id,username,display_name,avatar_url').limit(200):Promise.resolve({data:[]})
    ]);
    if(postsError)onNotice('Saved posts could not be retrieved: '+postsError.message);
    const byId=Object.fromEntries((posts||[]).map(p=>[p.id,{...p,author:(profiles||[]).find(person=>person.id===p.user_id)}]));
    setItems(ids.map(id=>byId[id]).filter(Boolean));
   }
  }else if(feature==='Reels'){
   const {data,error}=await db.from('favehub_posts').select('id,user_id,content,media_url,media_type,created_at').eq('media_type','video').not('media_url','is',null).order('created_at',{ascending:false}).limit(60);
   if(error)onNotice('Reels could not load: '+error.message);setItems(data||[]);
  }else if(feature==='Verified Accounts'){
   if(user){const {data}=await db.from('favehub_verification_requests').select('id,status,created_at').eq('user_id',user.id).order('created_at',{ascending:false}).limit(1);setMine(data||[])}
  }
  setLoading(false);
 }
 useEffect(()=>{load()},[feature,user?.id]);
 useEffect(()=>{if(feature!=='Reels'||!reelRoot.current)return;const videos=[...reelRoot.current.querySelectorAll('video')];const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{const video=entry.target;if(entry.isIntersecting){video.play().catch(()=>{});}else video.pause();}),{threshold:0.65});videos.forEach(video=>observer.observe(video));return()=>observer.disconnect()},[feature,items]);
 async function upload(){
  if(!user||!file)return null;
  const ext=file.name.split('.').pop()?.toLowerCase()||'bin',path=user.id+'/'+Date.now()+'-'+crypto.randomUUID()+'.'+ext;
  const {error}=await db.storage.from('favehub-media').upload(path,file,{upsert:false,contentType:file.type});
  if(error)throw error;return db.storage.from('favehub-media').getPublicUrl(path).data.publicUrl;
 }
 async function create(e){
  e.preventDefault();if(!user){onNotice('Please sign in first.');return}if(!title.trim()||!description.trim()){onNotice('Please complete the title and description.');return}
  setBusy(true);try{
   if(feature==='Communities'){
    const {error}=await db.from('favehub_communities').insert({owner_id:user.id,name:title.trim(),description:description.trim(),category});if(error)throw error;onNotice('Your community has been created.');
   }else if(feature==='Reels'){
    if(!file||!file.type.startsWith('video/'))throw new Error('Choose a video file for your reel.');
    if(file.size>100*1024*1024)throw new Error('Your video must be smaller than 100 MB.');
    const media_url=await upload();const {error}=await db.from('favehub_posts').insert({user_id:user.id,content:description.trim(),media_url,media_type:'video'});if(error)throw error;onNotice('Your reel has been published.');
   }else{
    if(!price||Number(price)<=0)throw new Error('Enter a valid price in naira.');
    const image_url=file?await upload():null;
    const {error}=await db.from('favehub_marketplace').insert({seller_id:user.id,title:title.trim(),description:description.trim(),category,price_ngn:Number(price),contact,image_url});if(error)throw error;onNotice('Your marketplace listing is live.');
   }
   setTitle('');setDescription('');setPrice('');setContact('');setFile(null);await load();
  }catch(err){onNotice(err.message||'Could not save. Check database setup.')}finally{setBusy(false)}
 }
 async function join(id){
  if(!user){onNotice('Sign in to join communities.');return}
  const {error}=await db.from('favehub_community_members').insert({community_id:id,user_id:user.id,role:'member'});
  if(error&&error.code!=='23505'){onNotice(error.message);return}setJoined(v=>[...v,id]);onNotice('You joined the community.');
 }
 async function save(id){
  if(!user){onNotice('Sign in to save posts.');return}
  const {error}=await db.from('favehub_saved_posts').insert({user_id:user.id,post_id:id});
  if(error&&error.code!=='23505')onNotice(error.message);else onNotice('Post saved to your collection.');
 }
 async function removeSaved(id){
  if(!user)return;
  const {error}=await db.from('favehub_saved_posts').delete().eq('user_id',user.id).eq('post_id',id);
  if(error){onNotice('Could not remove saved post: '+error.message);return}
  setItems(old=>old.filter(post=>post.id!==id));onNotice('Post removed from Saved Posts.');
 }
 async function apply(e){
  e.preventDefault();if(!user){onNotice('Sign in to request verification.');return}
  setBusy(true);const {error}=await db.from('favehub_verification_requests').insert({user_id:user.id,reason:description.trim(),profile_url:contact.trim()||null});
  setBusy(false);if(error)onNotice(error.message);else{onNotice('Verification request submitted for review.');setDescription('');setContact('');await load()}
 }
 const filtered=items.filter(x=>((x.name||x.title||x.content||'')+' '+(x.description||'')).toLowerCase().includes(query.toLowerCase()));
 if(feature==='Verified Accounts')return <section className="hub-extra"><header><BadgeCheck/><div><h2>Verified Accounts</h2><p>Request a genuine identity and authenticity review for your public profile.</p></div></header><div className="hub-extra-card"><h3>Verification request</h3>{mine.length?<p>Your latest request: <b>{mine[0].status}</b>. We will update its status after a moderator review.</p>:<form onSubmit={apply}><label>Why should your account be verified?<textarea required minLength="30" value={description} onChange={e=>setDescription(e.target.value)} placeholder="Tell us about your public work, creator presence, organisation or public identity (at least 30 characters)."/></label><label>Public website or social profile (optional)<input value={contact} onChange={e=>setContact(e.target.value)} placeholder="https://..."/></label><button className="primary" disabled={busy}>{busy?'Submitting…':'Submit for review'}</button></form>}<p className="hub-muted">Verification is reviewed by FAVEHUB moderators. A request does not guarantee a badge, and FAVEHUB will never ask for your password or payment to verify your account.</p></div></section>;
 return <section className="hub-extra">
  <header>{feature==='Communities'?<Users/>:feature==='Marketplace'?<Store/>:feature==='Reels'?<Clapperboard/>:<Bookmark/>}<div><h2>{feature}</h2><p>{feature==='Communities'?'Find your people, share interests and build groups.':feature==='Marketplace'?'Discover items listed by other FAVEHUB members.':feature==='Reels'?'Watch short videos from the community.':'Your saved posts, ready when you need them.'}</p></div></header>
  <div className="hub-extra-tools"><div className="hub-search"><Search/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder={'Search '+feature.toLowerCase()}/></div></div>
  {user&&(feature==='Communities'||feature==='Marketplace'||feature==='Reels')&&<details className="hub-create"><summary><Plus size={17}/> {feature==='Communities'?'Create a community':feature==='Marketplace'?'Create a listing':'Upload a reel'}</summary><form onSubmit={create}><label>{feature==='Communities'?'Community name':feature==='Marketplace'?'Item or service title':'Reel caption'}<input required maxLength="90" value={title} onChange={e=>setTitle(e.target.value)}/></label><label>Description<textarea required maxLength="2000" value={description} onChange={e=>setDescription(e.target.value)}/></label>{feature==='Reels'?<label>Video file (max 100 MB)<input type="file" accept="video/mp4,video/webm" required onChange={e=>setFile(e.target.files?.[0]||null)}/></label>:<label>Category<select value={category} onChange={e=>setCategory(e.target.value)}>{['General','Technology','Education','Business','Entertainment','Fashion','Food','Home','Services','Sports','Lifestyle'].map(x=><option key={x}>{x}</option>)}</select></label>}{feature==='Marketplace'&&<><label>Price (NGN)<input type="number" min="1" required value={price} onChange={e=>setPrice(e.target.value)}/></label><label>Contact details (phone or WhatsApp)<input required value={contact} onChange={e=>setContact(e.target.value)}/></label><label>Product photo (optional)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setFile(e.target.files?.[0]||null)}/></label></>}<button className="primary" disabled={busy}>{busy?'Saving…':feature==='Communities'?'Create community':feature==='Marketplace'?'Publish listing':'Publish reel'}</button></form></details>}
  {loading?<p className="hub-muted">Loading…</p>:!filtered.length?<div className="hub-empty"><div>{feature==='Reels'?<Play/>:feature==='Marketplace'?<ShoppingBag/>:<Users/>}</div><b>No {feature.toLowerCase()} to show yet</b><p>Be one of the first to add something to FAVEHUB.</p></div>:<div ref={reelRoot} className={feature==='Reels'?'reels-feed':'hub-cards'}>{filtered.map(x=>feature==='Reels'?<article className="reel-card" key={x.id}><video className="reel-video" src={x.media_url} controls playsInline muted preload="metadata"/><p>{x.content}</p><button onClick={()=>save(x.id)}><Bookmark size={16}/> Save</button></article>:<article className="hub-card" key={x.id}>{x.image_url&&<img src={x.image_url} alt={x.title}/>}<div className="hub-card-body"><span className="hub-category">{x.category||'FAVEHUB'}</span><h3>{x.name||x.title||x.content}</h3><p>{x.description||''}</p>{feature==='Marketplace'?<><strong className="hub-price">{money(x.price_ngn)}</strong><a className="hub-contact" href={'https://wa.me/'+(x.contact||'').replace(/[^0-9]/g,'')} target="_blank" rel="noreferrer">Contact seller on WhatsApp <ArrowUpRight size={15}/></a></>:<button className="primary" disabled={joined.includes(x.id)} onClick={()=>join(x.id)}>{joined.includes(x.id)?'Joined':'Join community'}</button>}{feature==='Saved Posts'&&<><p className="saved-post-text">{x.content}</p>{x.media_url&&(x.media_type==='video'?<video className="saved-post-media" src={x.media_url} controls playsInline preload="metadata"/>:<img className="saved-post-media" src={x.media_url} alt="Saved post media" loading="lazy"/>)}{x.music_url&&<div className="post-music-player"><b>♫ {x.music_title||'Music attached'}</b><audio controls preload="none" src={x.music_url}/></div>}<button className="saved-remove" onClick={()=>removeSaved(x.id)}>Remove from saved</button></>}</div></article>)}</div>}
  {feature==='Marketplace'&&<p className="hub-muted">Buyers and sellers arrange transactions directly. FAVEHUB does not hold payments or guarantee listings. Stay alert for scams and never share one-time passwords.</p>}
 </section>
}
