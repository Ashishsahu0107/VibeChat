import { useEffect, useRef, useState } from "react";
import {
  FiMic,
  FiMicOff,
  FiVideo,
  FiVideoOff,
  FiPhoneOff,
  FiArrowLeft,
  FiRefreshCw,
} from "react-icons/fi";
import { useSocket } from "../../context/SocketContext";
import toast from "react-hot-toast";

const ICE_SERVERS = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
  { urls: "stun:stun2.l.google.com:19302" },
  { urls: "stun:stun3.l.google.com:19302" },
  { urls: "stun:stun4.l.google.com:19302" },
  { urls: "stun:stun.cloudflare.com:3478" },
  { urls: "stun:global.stun.twilio.com:3478" },
  { urls: "stun:stun.services.mozilla.com" },
];

const VideoCall = ({
  authUser,
  callerId,
  callerName,
  callerSignal,
  onEndCall,
  isReceiving,
  calleeId,
  calleeName,
}) => {
  const [stream, setStream] = useState(null);
  const [callAccepted, setCallAccepted] = useState(isReceiving);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [isConnecting, setIsConnecting] = useState(!isReceiving);
  const [callDuration, setCallDuration] = useState(0);
  const [callError, setCallError] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [iceState, setIceState] = useState("new");
  const [facingMode, setFacingMode] = useState("user"); // "user" (front) or "environment" (back)
  const [isFlippingCamera, setIsFlippingCamera] = useState(false);

  const { socket, incomingIceCandidates, startRingback, stopRingback } = useSocket();
  const myVideo = useRef(null);
  const remoteVideo = useRef(null);
  const peerRef = useRef(null);
  const streamRef = useRef(null);
  const timerRef = useRef(null);
  const ringTimeoutRef = useRef(null);
  const pendingCandidates = useRef([]);

  useEffect(() => {
    let isCancelled = false;

    const initCall = async () => {
      try {
        const currentStream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: "user",
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });

        if (isCancelled) {
          currentStream.getTracks().forEach((t) => t.stop());
          return;
        }

        setStream(currentStream);
        streamRef.current = currentStream;

        if (myVideo.current) {
          myVideo.current.srcObject = currentStream;
        }

        const iceServers = [...ICE_SERVERS];
        if (import.meta.env.VITE_TURN_URL) {
          iceServers.push({
            urls: import.meta.env.VITE_TURN_URL,
            username: import.meta.env.VITE_TURN_USERNAME,
            credential: import.meta.env.VITE_TURN_CREDENTIAL,
          });
        }

        const peer = new RTCPeerConnection({ iceServers });
        peerRef.current = peer;

        currentStream.getTracks().forEach((track) => {
          peer.addTrack(track, currentStream);
        });

        peer.ontrack = (event) => {
          if (event.streams && event.streams[0]) {
            setRemoteStream(event.streams[0]);
            if (remoteVideo.current) {
              remoteVideo.current.srcObject = event.streams[0];
            }
          }
        };

        peer.oniceconnectionstatechange = () => {
          setIceState(peer.iceConnectionState);
        };

        peer.onicecandidate = (event) => {
          if (event.candidate && socket) {
            socket.emit("ice-candidate", {
              to: isReceiving ? callerId : calleeId,
              candidate: event.candidate,
            });
          }
        };

        if (isReceiving) {
          // Callee side
          if (callerSignal) {
            await peer.setRemoteDescription(new RTCSessionDescription(callerSignal));
          }

          if (incomingIceCandidates && incomingIceCandidates.length > 0) {
            for (const c of incomingIceCandidates) {
              try {
                await peer.addIceCandidate(new RTCIceCandidate(c));
              } catch {
                // Ignore an unavailable media source.
              }
            }
          }
          for (const c of pendingCandidates.current) {
            try {
              await peer.addIceCandidate(new RTCIceCandidate(c));
            } catch {
              // Ignore cleanup failures.
            }
          }
          pendingCandidates.current = [];

          const answer = await peer.createAnswer();
          await peer.setLocalDescription(answer);
          if (socket) {
            socket.emit("answer-call", { signal: answer, to: callerId });
          }
          startTimer();
          setCallAccepted(true);
          setIsConnecting(false);
        } else {
          // Caller side
          startRingback?.();
          const offer = await peer.createOffer({
            offerToReceiveVideo: true,
            offerToReceiveAudio: true,
          });
          await peer.setLocalDescription(offer);
          if (socket) {
            socket.emit("call-user", {
              userToCall: calleeId,
              signalData: offer,
              from: authUser._id,
              name: authUser.fullName,
              isVideoCall: true,
            });
          }

          // 35s unanswered timeout
          ringTimeoutRef.current = setTimeout(() => {
            stopRingback?.();
            toast("No answer");
            leaveCall();
          }, 35000);
        }
      } catch (err) {
        console.error("VideoCall media devices error:", err);
        setCallError("Camera or Microphone permission denied or unavailable.");
        toast.error("Camera or Microphone permission denied.");
      }
    };

    initCall();

    const handleCallAccepted = async (signal) => {
      stopRingback?.();
      if (ringTimeoutRef.current) clearTimeout(ringTimeoutRef.current);
      setCallAccepted(true);
      setIsConnecting(false);
      startTimer();

      if (peerRef.current && !peerRef.current.currentRemoteDescription) {
        try {
          await peerRef.current.setRemoteDescription(new RTCSessionDescription(signal));
          for (const c of pendingCandidates.current) {
            try {
              await peerRef.current.addIceCandidate(new RTCIceCandidate(c));
            } catch {
              // Ignore cleanup failures.
            }
          }
          pendingCandidates.current = [];
        } catch (e) {
          console.error("Error setting remote description for answer:", e);
        }
      }
    };

    const handleIceCandidate = async (candidate) => {
      if (peerRef.current) {
        if (peerRef.current.remoteDescription) {
          try {
            await peerRef.current.addIceCandidate(new RTCIceCandidate(candidate));
          } catch {
            // Ignore cleanup failures.
          }
        } else {
          pendingCandidates.current.push(candidate);
        }
      }
    };

    const handleCallEnded = () => {
      stopRingback?.();
      toast("Call ended");
      endCall();
    };

    const handleCallRejected = ({ reason }) => {
      stopRingback?.();
      if (ringTimeoutRef.current) clearTimeout(ringTimeoutRef.current);
      toast(reason === "offline" ? "User is offline" : "Call declined");
      endCall();
    };

    const handleCallBusy = () => {
      stopRingback?.();
      if (ringTimeoutRef.current) clearTimeout(ringTimeoutRef.current);
      toast("User is busy on another call");
      endCall();
    };

    if (socket) {
      socket.on("call-accepted", handleCallAccepted);
      socket.on("ice-candidate", handleIceCandidate);
      socket.on("call-ended", handleCallEnded);
      socket.on("call-rejected", handleCallRejected);
      socket.on("call-busy", handleCallBusy);
    }

    return () => {
      isCancelled = true;
      stopRingback?.();
      if (ringTimeoutRef.current) clearTimeout(ringTimeoutRef.current);
      if (socket) {
        socket.off("call-accepted", handleCallAccepted);
        socket.off("ice-candidate", handleIceCandidate);
        socket.off("call-ended", handleCallEnded);
        socket.off("call-rejected", handleCallRejected);
        socket.off("call-busy", handleCallBusy);
      }
      endCall();
    };
  }, []);

  // Ensure remote stream plays automatically
  useEffect(() => {
    if (remoteVideo.current && remoteStream) {
      remoteVideo.current.srcObject = remoteStream;
      remoteVideo.current.play().catch((e) => {
        console.warn("Autoplay policy delayed playback:", e);
      });
    }
  }, [remoteStream, callAccepted]);

  const startTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setCallDuration((prev) => prev + 1);
    }, 1000);
  };

  const formatDuration = (seconds) => {
    const m = Math.floor(seconds / 60)
      .toString()
      .padStart(2, "0");
    const s = (seconds % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  const endCall = () => {
    stopRingback?.();
    if (timerRef.current) clearInterval(timerRef.current);
    if (ringTimeoutRef.current) clearTimeout(ringTimeoutRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
    }
    if (peerRef.current) {
      peerRef.current.close();
      peerRef.current = null;
    }
    onEndCall();
  };

  const leaveCall = () => {
    if (socket) {
      socket.emit("end-call", {
        to: isReceiving ? callerId : calleeId,
        duration: callDuration,
      });
    }
    endCall();
  };

  const toggleMute = () => {
    if (stream) {
      const audioTrack = stream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = isMuted;
        setIsMuted(!isMuted);
      }
    }
  };

  const toggleVideo = () => {
    if (stream) {
      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = isVideoOff;
        setIsVideoOff(!isVideoOff);
      }
    }
  };

  // Flip Front/Back Camera on Mobile (or alternate webcams on Desktop)
  const toggleCameraFlip = async () => {
    if (isFlippingCamera || !streamRef.current || !peerRef.current) return;
    setIsFlippingCamera(true);

    const nextMode = facingMode === "user" ? "environment" : "user";

    try {
      let newStream;
      try {
        newStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { exact: nextMode } },
          audio: false,
        });
      } catch {
        // Fallback without exact requirement
        newStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: nextMode },
          audio: false,
        });
      }

      const newVideoTrack = newStream.getVideoTracks()[0];
      if (!newVideoTrack) {
        throw new Error("No video track found on camera");
      }

      // Replace track in active RTCPeerConnection sender
      const senders = peerRef.current.getSenders();
      const videoSender = senders.find((s) => s.track && s.track.kind === "video");
      if (videoSender) {
        await videoSender.replaceTrack(newVideoTrack);
      }

      // Stop and remove old video track
      const oldVideoTrack = streamRef.current.getVideoTracks()[0];
      if (oldVideoTrack) {
        oldVideoTrack.stop();
        streamRef.current.removeTrack(oldVideoTrack);
      }

      // Add new track to local stream
      streamRef.current.addTrack(newVideoTrack);
      setStream(streamRef.current);

      if (myVideo.current) {
        myVideo.current.srcObject = streamRef.current;
      }

      setFacingMode(nextMode);
      toast.success(`Camera flipped to ${nextMode === "user" ? "front" : "back"}`);
    } catch (err) {
      console.warn("Camera flip notice:", err.message);
      toast("Camera switch not supported on this device");
    } finally {
      setIsFlippingCamera(false);
    }
  };

  const displayName = isReceiving ? callerName : calleeName;

  return (
    <div className="fixed inset-0 z-[150] bg-[#0A0D14] flex items-center justify-center overflow-hidden select-none">
      <div className="relative w-full h-[100dvh] md:max-w-6xl md:h-[90vh] md:p-4 flex flex-col">
        {/* Top-Left Back Button & Status / Duration */}
        <div className="absolute top-4 left-4 z-30 flex items-center gap-3">
          <button
            onClick={leaveCall}
            className="w-10 h-10 rounded-full bg-black/50 hover:bg-black/70 text-white flex items-center justify-center transition-colors cursor-pointer border border-white/15 backdrop-blur-md shadow-lg"
            title="Back"
          >
            <FiArrowLeft size={18} />
          </button>

          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-black/60 border border-white/15 backdrop-blur-md shadow-lg">
            <span
              className={`w-2 h-2 rounded-full ${
                callAccepted ? "bg-emerald-400 animate-pulse" : "bg-cyan-400 animate-ping"
              }`}
            />
            <span className="text-xs font-semibold text-slate-200 font-mono tracking-wider">
              {callAccepted ? formatDuration(callDuration) : isConnecting ? "Connecting..." : "Ringing..."}
            </span>
          </div>
        </div>

        {/* Remote Video or Waiting Screen */}
        <div className="flex-1 w-full h-full relative bg-[#0C101D] md:rounded-[32px] overflow-hidden shadow-2xl flex items-center justify-center border border-white/10">
          {callError ? (
            <div className="w-full h-full flex flex-col items-center justify-center text-rose-400 bg-rose-950/20 p-6 text-center">
              <FiVideoOff className="w-16 h-16 sm:w-20 sm:h-20 mb-4" />
              <h2 className="text-xl sm:text-2xl font-bold">{callError}</h2>
              <p className="mt-2 text-sm sm:text-base text-white/60 max-w-sm">
                Check browser permissions or ensure a camera/mic is connected.
              </p>
            </div>
          ) : callAccepted ? (
            <>
              <video
                playsInline
                ref={remoteVideo}
                autoPlay
                className="w-full h-full object-cover"
              />
              {iceState !== "connected" && iceState !== "completed" && (
                <div className="absolute top-4 left-36 z-20 text-white px-3.5 py-1.5 rounded-full text-xs font-mono border border-white/15 flex items-center gap-2 shadow-lg bg-black/60 backdrop-blur-md">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      iceState === "failed" || iceState === "disconnected"
                        ? "bg-rose-400 animate-ping"
                        : "bg-amber-400 animate-pulse"
                    }`}
                  />
                  <span>Network: {iceState}...</span>
                </div>
              )}
            </>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-white p-6 text-center">
              <div className="relative mb-6">
                <div className="absolute inset-0 bg-cyan-500/25 rounded-full blur-2xl animate-pulse" />
                <div className="relative w-28 sm:w-36 h-28 sm:h-36 rounded-full p-1 bg-gradient-to-tr from-cyan-400 via-blue-500 to-purple-600 shadow-2xl shadow-cyan-500/30">
                  <div className="w-full h-full rounded-full overflow-hidden bg-slate-950">
                    <img
                      src={`https://ui-avatars.com/api/?name=${encodeURIComponent(
                        displayName || "User"
                      )}&background=0F172A&color=38BDF8`}
                      alt="User"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight mb-2 text-white">
                {displayName}
              </h2>
              <p className="text-sm font-medium text-cyan-300 font-mono px-4 py-1.5 rounded-full border border-cyan-400/30 bg-cyan-950/40 mt-1 shadow-lg shadow-black/40">
                {isConnecting ? `Connecting to ${displayName}...` : `Ringing ${displayName}...`}
              </p>
            </div>
          )}
        </div>

        {/* Local Video (Floating Picture-in-Picture) */}
        <div className="absolute top-4 right-4 sm:top-6 sm:right-6 w-24 sm:w-36 md:w-44 aspect-[3/4] bg-slate-900 rounded-2xl overflow-hidden shadow-2xl border-2 border-cyan-500/50 backdrop-blur-md z-30 transition-all duration-200">
          <video
            playsInline
            muted
            ref={myVideo}
            autoPlay
            className="w-full h-full object-cover"
          />
        </div>

        {/* Controls Bar */}
        <div className="absolute bottom-6 sm:bottom-8 left-1/2 -translate-x-1/2 z-30 flex items-center gap-4 sm:gap-5 px-6 sm:px-8 py-3.5 rounded-full shadow-2xl border border-white/15 bg-black/60 backdrop-blur-2xl">
          {/* Flip / Switch Camera */}
          <button
            onClick={toggleCameraFlip}
            className={`w-12 h-12 rounded-full flex items-center justify-center transition-all duration-200 border border-white/10 bg-white/10 hover:bg-white/20 text-white cursor-pointer ${
              isFlippingCamera ? "animate-spin" : ""
            }`}
            title="Switch Front/Back Camera"
          >
            <FiRefreshCw className="text-lg" />
          </button>

          {/* Microphone Mute */}
          <button
            onClick={toggleMute}
            className={`w-12 h-12 rounded-full flex items-center justify-center transition-all duration-200 border cursor-pointer ${
              isMuted
                ? "bg-rose-500/80 hover:bg-rose-500 text-white border-rose-400/50 shadow-lg shadow-rose-500/30"
                : "bg-white/10 hover:bg-white/20 text-white border-white/10"
            }`}
            title={isMuted ? "Unmute Mic" : "Mute Mic"}
          >
            {isMuted ? <FiMicOff className="text-xl" /> : <FiMic className="text-xl" />}
          </button>

          {/* Video Camera Toggle */}
          <button
            onClick={toggleVideo}
            className={`w-12 h-12 rounded-full flex items-center justify-center transition-all duration-200 border cursor-pointer ${
              isVideoOff
                ? "bg-rose-500/80 hover:bg-rose-500 text-white border-rose-400/50 shadow-lg shadow-rose-500/30"
                : "bg-white/10 hover:bg-white/20 text-white border-white/10"
            }`}
            title={isVideoOff ? "Turn Video On" : "Turn Video Off"}
          >
            {isVideoOff ? <FiVideoOff className="text-xl" /> : <FiVideo className="text-xl" />}
          </button>

          {/* Red End Call Button */}
          <button
            onClick={leaveCall}
            className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#EF4444] hover:bg-[#DC2626] text-white flex items-center justify-center shadow-lg shadow-red-500/40 hover:scale-105 active:scale-95 transition-all border border-red-400/40 cursor-pointer"
            title="End Call"
          >
            <FiPhoneOff className="text-xl" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default VideoCall;
