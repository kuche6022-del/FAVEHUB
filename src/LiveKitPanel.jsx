import React,{useEffect,useRef,useState}from'react';
import{Room,RoomEvent,Track}from'livekit-client';
import{Video,VideoOff,Mic,MicOff,PhoneOff,Radio,Users}from'lucide-react';
function MediaTile({item}){const ref=useRef(null);useEffect(()=>{if(!ref.current||!item.track)return;item.track.attach(ref.current);return()=>{item.track.detach(ref.current)}},[item.track]);return <div className="live-tile">{item.track.kind===Track.Kind.Video?<video ref={ref} autoPlay playsInline muted={item.local}/>:<audio ref={ref} autoPlay/>}<span>{item.local?'You':item.identity}</span></div>}
export default function LiveKitPanel({mode,onNotice,user}){
 const [code,setCode]=useState('');const [joined,setJoined]=useState(false);const [joining,setJoining]=useState(false);const [tracks,setTracks]=useState([]);const [mic,setMic]=useState(true);const [camera,setCamera]=useState(true);const [role,setRole]=useState(mode==='live'?'viewer':'caller');const roomRef=useRef(null);
 const live=mode==='live';const voice=mode==='voice';
 async function join(){
  if(!user){onNotice('Please log in before joining a video room.');return}
  if(code.trim().length<3){onNotice('Room codes must contain at least 3 characters.');return}
  const sb=window.__favehubSupabase;if(!sb){onNotice('FAVEHUB is not connected to Supabase.');return}
  setJoining(true);
  const roomName=(live?'favehub-live-':'favehub-call-')+code.trim().toLowerCase().replace(/[^a-z0-9-]/g,'-').slice(0,50);
  const tokenRole=live?(role==='host'?'host':'viewer'):'caller';
  const{data,error}=await sb.functions.invoke('favehub-livekit-token',{body:{roomName,role:tokenRole}});
  if(error||!data?.token||!data?.url){setJoining(false);onNotice(error?.message||data?.error||'Could not get a secure video token. Check the LiveKit setup.');return}
  try{
   const room=new Room({adaptiveStream:true,dynacast:true});roomRef.current=room;
   const refresh=()=>{const all=[];for(const p of room.remoteParticipants.values())for(const pub of p.trackPublications.values())if(pub.track)all.push({track:pub.track,identity:p.identity,local:false});for(const pub of room.localParticipant.trackPublications.values())if(pub.track)all.push({track:pub.track,identity:'You',local:true});setTracks(all)};
   room.on(RoomEvent.TrackSubscribed,refresh);room.on(RoomEvent.TrackUnsubscribed,refresh);room.on(RoomEvent.LocalTrackPublished,refresh);room.on(RoomEvent.LocalTrackUnpublished,refresh);room.on(RoomEvent.ParticipantDisconnected,refresh);
   await room.connect(data.url,data.token);
   if(tokenRole!=='viewer'){await room.localParticipant.setMicrophoneEnabled(true);await room.localParticipant.setCameraEnabled(!voice)}
   refresh();setJoined(true);onNotice(live?(tokenRole==='host'?'You are live. Share the room code with viewers.':'You joined the live stream.') :voice?'You joined the voice call.':'You joined the video call.');
  }catch(e){roomRef.current?.disconnect();roomRef.current=null;onNotice('Could not join video: '+(e?.message||'Please check camera and microphone permissions.'))}
  setJoining(false);
 }
 async function leave(){roomRef.current?.disconnect();roomRef.current=null;setTracks([]);setJoined(false);onNotice('You left the video room.')}
 async function toggleMic(){const next=!mic;await roomRef.current?.localParticipant.setMicrophoneEnabled(next);setMic(next)}
 async function toggleCamera(){const next=!camera;await roomRef.current?.localParticipant.setCameraEnabled(next);setCamera(next)}
 useEffect(()=>()=>{roomRef.current?.disconnect()},[]);
 return <section className="live-panel"><div className="live-panel-head"><div className="live-icon">{live?<Radio/>:<Video/>}</div><div><h2>{live?'Live streaming':voice?'Voice calls':'Video calls'}</h2><p>{live?'Broadcast to FAVEHUB members or join a live room.':voice?'Start or join a private audio call.':'Start or join a private face-to-face call.'}</p></div></div>
 {!joined?<div className="live-join"><label>Room code<input value={code} onChange={e=>setCode(e.target.value)} placeholder={live?'e.g. friday-chat':'e.g. call-with-friends'}/></label>{live&&<label>Join as<select value={role} onChange={e=>setRole(e.target.value)}><option value="viewer">Viewer</option><option value="host">Host / broadcaster</option></select></label>}<button className="primary" disabled={joining} onClick={join}>{joining?'Connecting…':live?(role==='host'?'Go live':'Join live stream'):voice?'Start / join voice call':'Start / join video call'}</button><p className="live-help">{live?'Hosts publish video and viewers watch. Share the same room code with your audience.':'Both people must enter the same room code to connect.'} Camera and microphone permission will be requested when you join.</p></div>:<><div className="live-room-meta"><span className="live-indicator">{live&&role==='host'?'● LIVE':'● CONNECTED'}</span><span><Users size={15}/> {tracks.filter(t=>!t.local).length+1} participant(s)</span><span>Room: {code}</span></div><div className="live-grid">{tracks.map((item,i)=><MediaTile key={item.identity+'-'+i} item={item}/>)}</div><div className="live-controls">{!live||role==='host'?<><button onClick={toggleMic}>{mic?<Mic/>:<MicOff/>}{mic?'Mute':'Unmute'}</button>{!voice&&<button onClick={toggleCamera}>{camera?<Video/>:<VideoOff/>}{camera?'Camera off':'Camera on'}</button>}</>:null}<button className="leave" onClick={leave}><PhoneOff/> Leave</button></div></>}
 </section>
}
