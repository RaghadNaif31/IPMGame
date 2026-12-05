let tracker, cameraStream, cameraVideo, trackingFrame, preview, overlay, statusText;
let previousVideoTime = -1, lastDetection = 0, pending;
const CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21';
function showCameraPreview(){
 if(preview) return;
 preview=document.createElement('div');
 preview.style.cssText='position:fixed;right:12px;bottom:12px;width:220px;max-width:35vw;z-index:99999;background:#09031f;border:2px solid #5b35ff;border-radius:10px;overflow:hidden;pointer-events:none';
 const stage=document.createElement('div'); stage.style.cssText='position:relative;aspect-ratio:4/3';
 cameraVideo=document.createElement('video'); cameraVideo.muted=true; cameraVideo.autoplay=true; cameraVideo.playsInline=true;
 cameraVideo.style.cssText='width:100%;height:100%;object-fit:contain;display:block;transform:scaleX(-1)';
 overlay=document.createElement('canvas'); overlay.width=320;overlay.height=240;
 overlay.style.cssText='position:absolute;inset:0;width:100%;height:100%;background:transparent;border:0;box-shadow:none;transform:scaleX(-1)';
 statusText=document.createElement('div'); statusText.style.cssText='font:12px Arial;color:white;padding:6px';statusText.textContent='Requesting camera...';
 stage.append(cameraVideo,overlay);preview.append(stage,statusText);document.body.append(preview);
}
function enableHandTracking(){
 if(tracker && cameraStream?.active) return Promise.resolve();
 if(pending) return pending;
 showCameraPreview();
 pending=(async()=>{
 try{
 if(!navigator.mediaDevices?.getUserMedia) throw new Error('Camera requires HTTPS');
 cameraStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:320},height:{ideal:240},frameRate:{ideal:24,max:30}},audio:false});
 cameraVideo.srcObject=cameraStream;
 await cameraVideo.play();statusText.textContent='Loading hand tracking...';
 const {FilesetResolver,HandLandmarker}=await import(CDN+'/vision_bundle.mjs');
 const vision=await FilesetResolver.forVisionTasks(CDN+'/wasm');
 const options={baseOptions:{modelAssetPath:new URL('hand_landmarker.task',document.baseURI).href,delegate:'GPU'},runningMode:'VIDEO',numHands:1};
 try{tracker=await HandLandmarker.createFromOptions(vision,options);}catch(e){console.warn('GPU unavailable',e);options.baseOptions.delegate='CPU';tracker=await HandLandmarker.createFromOptions(vision,options);}
 statusText.textContent='Ready';previousVideoTime=-1;lastDetection=0;trackHand(performance.now());
 }catch(e){console.error(e);gestureJump=false;statusText.textContent='Camera/tracking: '+e.message+' — Space still works';}
 finally{pending=null;}
 })();return pending;
}
function trackHand(now){
 if(!tracker)return;
 try{
 if(gameRunning && now-lastDetection>=85 && cameraVideo.readyState>=2 && cameraVideo.currentTime!==previousVideoTime){
 lastDetection=now;previousVideoTime=cameraVideo.currentTime;
 const hand=tracker.detectForVideo(cameraVideo,now).landmarks[0];
 const raised=(tip,pip)=>hand[pip].y-hand[tip].y>0.045;
 gestureJump=!!hand&&raised(8,6)&&!raised(12,10)&&!raised(16,14)&&!raised(20,18);
 const c=overlay.getContext('2d');c.clearRect(0,0,320,240);c.fillStyle='#00ff00';
 if(hand)for(const lm of hand){c.beginPath();c.arc(lm.x*320,lm.y*240,2.5,0,Math.PI*2);c.fill();}
 statusText.textContent=!hand?'NO HAND':gestureJump?'JUMP':'ACTION';
 }else if(!gameRunning)gestureJump=false;
 }catch(e){console.error(e);gestureJump=false;statusText.textContent='Tracking error: '+e.message;return;}
 trackingFrame=requestAnimationFrame(trackHand);
}
window.addEventListener('pagehide',()=>{cancelAnimationFrame(trackingFrame);cameraStream?.getTracks().forEach(t=>t.stop());tracker?.close();});
