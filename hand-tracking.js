// Browser port of the original Finger.py gesture logic.
let tracker, cameraStream, cameraVideo, trackingFrame;
let previousVideoTime = -1;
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
    const {FilesetResolver, HandLandmarker} = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/vision_bundle.mjs');
    const vision = await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm');
    tracker = await HandLandmarker.createFromOptions(vision, {baseOptions:{modelAssetPath:new URL('hand_landmarker.task',document.baseURI).href},runningMode:'VIDEO',numHands:1});
    previousVideoTime = -1;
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
    } else if (!gameRunning) gestureJump = false;
  } catch (err) { console.warn(err); stopHandTracking(); return; }
  trackingFrame = requestAnimationFrame(trackHand);
}
function stopHandTracking() {
  cancelAnimationFrame(trackingFrame);
  cameraStream?.getTracks().forEach(t=>t.stop());
  tracker?.close(); tracker = null; cameraStream = null; gestureJump = false;
}
window.addEventListener('pagehide',stopHandTracking);
