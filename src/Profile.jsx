import React,{useEffect,useState}from'react';
import{Camera,Save,UserRound,MapPin,Globe,AtSign}from'lucide-react';
export default function Profile({user,onNotice}) {
 const [name,setName]=useState(user?.user_metadata?.display_name||'');
 const [username,setUsername]=useState(user?.user_metadata?.username||'');
 const [bio,setBio]=useState(user?.user_metadata?.bio||'');
 const [location,setLocation]=useState(user?.user_metadata?.location||'');
 const [website,setWebsite]=useState(user?.user_metadata?.website||'');
 const [avatar,setAvatar]=useState(user?.user_metadata?.avatar_url||'');
 const [busy,setBusy]=useState(false);
 useEffect(()=>{setName(user?.user_metadata?.display_name||'');setUsername(user?.user_metadata?.username||'');setBio(user?.user_metadata?.bio||'');setLocation(user?.user_metadata?.location||'');setWebsite(user?.user_metadata?.website||'');setAvatar(user?.user_metadata?.avatar_url||'')},[user?.id]);
 async function upload(file){
  if(!file)return;
  if(!file.type.startsWith('image/')){onNotice('Please choose an image file.');return}
  if(file.size>5*1024*1024){onNotice('Choose an image smaller than 5 MB.');return}
  setBusy(true);
  const path=user.id+'/'+Date.now()+'-'+file.name.replace(/[^a-zA-Z0-9._-]/g,'-');
  const{error}=await window.__favehubSupabase.storage.from('favehub-media').upload(path,file,{upsert:true,contentType:file.type});
  if(error){setBusy(false);onNotice('Photo upload failed: '+error.message+' Check the FAVEHUB storage setup.');return}
  const{data}=window.__favehubSupabase.storage.from('favehub-media').getPublicUrl(path);
  setAvatar(data.publicUrl);setBusy(false);onNotice('Profile photo uploaded. Save your profile to finish.');
 }
 async function save(){
  const cleanUsername=username.trim().replace(/^@/,'').toLowerCase();
  if(!/^[a-z0-9_]{3,20}$/.test(cleanUsername)){onNotice('Username must be 3–20 characters and use only letters, numbers, or underscores.');return}
  setBusy(true);
  const{error}=await window.__favehubSupabase.auth.updateUser({data:{app:'favehub',display_name:name.trim(),username:cleanUsername,bio:bio.trim(),location:location.trim(),website:website.trim(),avatar_url:avatar}});
  setBusy(false);onNotice(error?'Could not save profile: '+error.message:'Your profile has been saved.');
 }
 if(!user)return <section className="profile-panel"><h2>Sign in to create your profile</h2><p>Your profile photo and personal details are saved to your FAVEHUB account.</p></section>;
 return <section className="profile-panel">
  <div className="profile-cover"><div className="profile-avatar-wrap">{avatar?<img src={avatar} alt="Your profile" className="profile-avatar"/>:<div className="profile-avatar profile-placeholder"><UserRound/></div>}<label className="avatar-upload" title="Upload profile picture"><Camera size={17}/><input type="file" accept="image/*" onChange={e=>upload(e.target.files?.[0])}/></label></div></div>
  <div className="profile-heading"><div><h2>{name||'Your profile'}</h2><p>@{username||user.email?.split('@')[0]||'member'}</p></div><span className="profile-account">FAVEHUB member</span></div>
  <div className="profile-form">
   <label>Full name<input value={name} onChange={e=>setName(e.target.value)} placeholder="Your name"/></label>
   <label>Username<input value={username} onChange={e=>setUsername(e.target.value)} placeholder="Choose a username"/></label>
   <label className="profile-wide">Bio<textarea value={bio} onChange={e=>setBio(e.target.value)} maxLength={160} placeholder="Tell people a little about yourself (160 characters)"/></label>
   <label><span><MapPin size={14}/> Location</span><input value={location} onChange={e=>setLocation(e.target.value)} placeholder="City or country"/></label>
   <label><span><Globe size={14}/> Website</span><input value={website} onChange={e=>setWebsite(e.target.value)} placeholder="https://yourwebsite.com"/></label>
   <button className="primary profile-save" disabled={busy} onClick={save}><Save size={16}/>{busy?'Saving…':'Save profile'}</button>
  </div>
 </section>
}
