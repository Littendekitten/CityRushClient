export default {
  id:"online-play", name:"CityRush Online", description:"Connects this instance to the CityRush multiplayer WebSocket server.",
  init(api){
    const cfg=api.modConfig||{};const raw=String(cfg.onlineServerUrl||"").trim();
    if(!raw){api.showNotice?.("Online server URL is not set. Add it in the instance settings.");return;}
    let wsUrl;try{const u=new URL(raw);u.protocol=u.protocol==="https:"?"wss:":u.protocol==="http:"?"ws:":u.protocol;if(!["ws:","wss:"].includes(u.protocol))throw new Error("Use an https:// Render URL or wss:// address.");u.pathname=(u.pathname.replace(/\/$/,"")||"")+"/ws";wsUrl=u.toString();}catch(e){throw new Error(`Invalid multiplayer server URL: ${e.message}`)}
    const room=String(cfg.onlineRoomCode||"lobby").trim().slice(0,24)||"lobby";
    const name=String(cfg.onlinePlayerName||"CityRush Player").trim().slice(0,20)||"CityRush Player";
    const THREE=api.THREE, remote=new Map();let socket=null,sendAt=0,disposed=false,connected=false,retry=0,retryTimer=0;
    const status=document.createElement("div");status.id="cityrush-online-status";status.textContent="Connecting to CityRush Online…";status.style.cssText="position:fixed;top:56px;left:50%;transform:translateX(-50%);z-index:9999;background:#071525dd;border:1px solid #3d82b7;color:#e8f5ff;padding:7px 12px;border-radius:10px;font:12px system-ui;pointer-events:none";document.body.appendChild(status);
    const colors=[0x398bd0,0x33b58a,0xd18c35,0x9667d5,0xd45a76,0x55aeb9];
    function makeAvatar(id,label){const root=new THREE.Group(),mat=new THREE.MeshStandardMaterial({color:colors[Math.abs(hash(id))%colors.length],roughness:.72}),skin=new THREE.MeshStandardMaterial({color:0xc99772,roughness:.86});const body=new THREE.Mesh(new THREE.BoxGeometry(.52,.78,.3),mat);body.position.y=1.02;body.castShadow=true;const head=new THREE.Mesh(new THREE.SphereGeometry(.22,12,10),skin);head.position.y=1.58;head.castShadow=true;root.add(body,head);api.scene.add(root);return {root,label};}
    function hash(s){let h=0;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h|0;}
    function ensurePeer(peer){if(!peer||peer.id===selfId)return null;let item=remote.get(peer.id);if(!item){item=makeAvatar(peer.id,peer.name||"Player");remote.set(peer.id,item);}return item;}
    function applyPeer(peer){const item=ensurePeer(peer);if(!item)return;const p=peer.position||{};if([p.x,p.y,p.z].every(Number.isFinite)){item.root.position.set(p.x,p.y,p.z);item.root.rotation.y=Number.isFinite(peer.yaw)?peer.yaw:0;}}
    let selfId=crypto.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`;
    function connect(){if(disposed)return;try{socket=new WebSocket(wsUrl);}catch(e){status.textContent=`Online unavailable: ${e.message}`;return;}
      socket.addEventListener("open",()=>{connected=true;retry=0;status.textContent=`Online · room ${room}`;socket.send(JSON.stringify({type:"join",room,name,playerId:selfId,version:api.version}));});
      socket.addEventListener("message",event=>{let msg;try{msg=JSON.parse(event.data)}catch{return;}if(msg.type==="joined"){selfId=msg.playerId||selfId;status.textContent=`Online · room ${room}`;}else if(msg.type==="snapshot"){(msg.players||[]).forEach(applyPeer);status.textContent=`Online · room ${room} · ${msg.players?.length||0}+ players`;}else if(msg.type==="peer-joined"){applyPeer(msg.player);}else if(msg.type==="peer-left"){const item=remote.get(msg.playerId);if(item){api.scene.remove(item.root);disposeObject(item.root);remote.delete(msg.playerId);}}else if(msg.type==="state"){applyPeer(msg.player);}else if(msg.type==="error"){status.textContent=`Online: ${String(msg.message||"server error")}`;}});
      socket.addEventListener("close",()=>{connected=false;if(disposed)return;status.textContent="Online disconnected · reconnecting…";retry=Math.min(retry+1,6);retryTimer=setTimeout(connect,Math.min(15000,1000*2**retry));});
      socket.addEventListener("error",()=>{status.textContent="Online connection error";});
    }
    function disposeObject(root){root.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>m.dispose());}})}
    function tick(now){if(disposed||!connected||socket?.readyState!==WebSocket.OPEN)return;if(now-sendAt<100)return;sendAt=now;const p=api.getPlayerPosition?.()||api.player?.position||{x:0,y:0,z:0};socket.send(JSON.stringify({type:"state",position:{x:Number(p.x)||0,y:Number(p.y)||0,z:Number(p.z)||0},yaw:Number(api.player?.rotation?.y)||0}));}
    api.onFrame?.(tick);connect();api.online={get connected(){return connected},room};
    api.onModUnload(()=>{disposed=true;clearTimeout(retryTimer);try{socket?.close(1000,"instance closed");}catch{};for(const item of remote.values()){api.scene.remove(item.root);disposeObject(item.root);}remote.clear();status.remove();api.online=null;});
  }
};
