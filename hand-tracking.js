// Browser port of the original Finger.py gesture logic.
let tracker, cameraStream, cameraVideo, trackingFrame;
let previousVideoTime = -1;
let preview, overlay, statusText;
function showCameraPreview() {
  preview = document.createElement('div');
  preview.style.cssText = 'position:fixed;right:12px;bottom:12px;width:min(220px,30vw);z-index:1000;background:#09031f;border:2px solid #5b35ff;border-radius:10px;overflow:hidden;box-shadow:0 0 12px #5b35ff;pointer-events:none';
  const stage = document.createElement('div');
  stage.style.cssText = 'position:relative;line-height:0';
  cameraVideo.style.cssText = 'width:100%;height:auto;display:block;transform:scaleX(-1)';
  overlay = document.createElement('canvas');
  overlay.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;background:transparent;border:0;box-shadow:none;transform:scaleX(-1)';
  stage.append(cameraVideo,overlay);
  statusText = document.createElement('div');
  statusText.style.cssText = 'font: bold 13px Arial;color:#00ffe5;padding:6px';
  statusText.textContent = 'Loading hand tracking...';
  preview.append(stage,statusText); document.body.append(preview);
}
function drawHand(hand) {
  overlay.width = cameraVideo.videoWidth; overlay.height = cameraVideo.videoHeight;
  const ctx = overlay.getContext('2d'); ctx.fillStyle = '#00ff00';
  if (hand) for (const lm of hand) {ctx.beginPath();ctx.arc(lm.x*overlay.width,lm.y*overlay.height,4,0,Math.PI*2);ctx.fill();}
  statusText.textContent = !hand ? 'NO HAND' : gestureJump ? 'JUMP' : 'ACTION';
}
async function enableHandTracking() {
  if (tracker && cameraStream?.active) return;
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera requires HTTPS or localhost');
  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640},height:{ideal:480}},audio:false});
    cameraVideo = document.createElement('video');
    cameraVideo.muted = true;
    cameraVideo.playsInline = true;
    cameraVideo.srcObject = cameraStream;
    await cameraVideo.play();
    showCameraPreview();
    const {FilesetResolver, HandLandmarker} = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/vision_bundle.mjs');
    const vision = await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm');
    tracker = await HandLandmarker.createFromOptions(vision, {baseOptions:{modelAssetPath:new URL('hand_landmarker.task',document.baseURI).href},runningMode:'VIDEO',numHands:1});
    previousVideoTime = -1;
    statusText.textContent = 'Ready';
    trackingFrame = requestAnimationFrame(trackHand);
  } catch (err) { stopHandTracking(); throw err; }
}
function trackHand() {
  try {
    if (gameRunning && cameraVideo.readyState >= 2 && cameraVideo.currentTime !== previousVideoTime) {
      previousVideoTime = cameraVideo.currentTime;
      const hand = tracker.detectForVideo(cameraVideo,performance.now()).landmarks[0];
      const raised = (tip,pip) => hand[pip].y - hand[tip].y > 0.045;
      gestureJump = !!hand && raised(8,6) && !raised(12,10) && !raised(16,14) && !raised(20,18);
      drawHand(hand);
    } else if (!gameRunning) gestureJump = false;
  } catch (err) { console.warn(err); stopHandTracking(); alert('Hand tracking stopped: ' + err.message); return; }
  trackingFrame = requestAnimationFrame(trackHand);
}
function stopHandTracking() {
  cancelAnimationFrame(trackingFrame);
  preview?.remove(); preview = null;
  cameraStream?.getTracks().forEach(t=>t.stop());
  tracker?.close(); tracker = null; cameraStream = null; gestureJump = false;
}
window.addEventListener('pagehide',stopHandTracking);
