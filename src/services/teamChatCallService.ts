import { computed, reactive, shallowRef } from 'vue'
import {
  getDatabase,
  onValue,
  push,
  ref as dbRef,
  remove,
  set,
  update
} from 'firebase/database'
import { getSharedFirebaseApp, useFirebaseAuth } from './firebaseAuth'
import { sendTopicMessage } from './teamChatService'
import {
  showLocalSystemNotification,
  startIncomingCallRingtone,
  stopIncomingCallRingtone,
  triggerServerPushNotification
} from './teamChatNotifications'

export interface CallParticipant {
  uid: string
  name: string
  email: string
  avatar: string
  joinedAt: number
  muted: boolean
  videoOff: boolean
  screenSharing?: boolean
}

export interface TeamCallDoc {
  id: string
  topicId: string
  topicName: string
  callType: 'audio' | 'video'
  status: 'ringing' | 'active' | 'ended'
  startedByUid: string
  startedByName: string
  startedByAvatar: string
  startedAt: number
  endedAt?: number
  memberUids?: Record<string, boolean>
  participants: Record<string, CallParticipant>
}

export interface RemotePeerStream {
  uid: string
  name: string
  avatar: string
  muted: boolean
  videoOff: boolean
  screenSharing: boolean
  stream: MediaStream | null
  hasVideo: boolean
  hasAudio: boolean
  trackVersion: number
  connectionState: string
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' }
  ],
  iceCandidatePoolSize: 4
}

const MAX_CALL_AGE_MS = 4 * 60 * 60 * 1000

const callState = reactive<{
  activeCalls: TeamCallDoc[]
  currentCall: TeamCallDoc | null
  incomingCall: TeamCallDoc | null
  micMuted: boolean
  videoOff: boolean
  hasLocalAudio: boolean
  hasLocalVideo: boolean
  localStreamVersion: number
  facingMode: 'user' | 'environment'
  screenSharing: boolean
  minimized: boolean
  connecting: boolean
  callError: string
  autoplayBlocked: boolean
  elapsedSec: number
  remotePeers: Record<string, RemotePeerStream>
}>({
  activeCalls: [],
  currentCall: null,
  incomingCall: null,
  micMuted: false,
  videoOff: true,
  hasLocalAudio: false,
  hasLocalVideo: false,
  localStreamVersion: 0,
  facingMode: 'user',
  screenSharing: false,
  minimized: false,
  connecting: false,
  callError: '',
  autoplayBlocked: false,
  elapsedSec: 0,
  remotePeers: {}
})

const localStreamRef = shallowRef<MediaStream | null>(null)
const remoteStreamMap = new Map<string, MediaStream>()
const peerConnections = new Map<string, RTCPeerConnection>()
const peerUnsubs = new Map<string, Array<() => void>>()
const addedCandidateKeys = new Map<string, Set<string>>()
const peerOfferSeqMap = new Map<string, number>()
const declinedCallIds = new Set<string>()

let unsubAllCalls: (() => void) | null = null
let unsubCurrentCall: (() => void) | null = null
let callDurationTimer: number | null = null
let screenTrack: MediaStreamTrack | null = null
let activeTransitionCallId: string | null = null

function getDb() {
  return getDatabase(getSharedFirebaseApp())
}

function makePairKey(uidA: string, uidB: string): string {
  return uidA < uidB ? `${uidA}__${uidB}` : `${uidB}__${uidA}`
}

function refreshLocalStreamState(stream: MediaStream | null): void {
  if (!stream) {
    localStreamRef.value = null
    callState.hasLocalAudio = false
    callState.hasLocalVideo = false
    callState.localStreamVersion += 1
    return
  }
  const liveTracks = stream.getTracks().filter((t) => t.readyState === 'live')
  const fresh = new MediaStream(liveTracks)
  localStreamRef.value = fresh
  const audioTracks = fresh.getAudioTracks()
  const videoTracks = fresh.getVideoTracks()
  callState.hasLocalAudio = audioTracks.length > 0
  callState.hasLocalVideo = videoTracks.some((t) => t.enabled)
  callState.localStreamVersion += 1
}

function normalizeCall(id: string, raw: any): TeamCallDoc | null {
  if (!raw || typeof raw !== 'object') return null
  const participantsRaw = raw.participants && typeof raw.participants === 'object' ? raw.participants : {}
  const participants: Record<string, CallParticipant> = {}
  for (const [uid, p] of Object.entries(participantsRaw)) {
    if (!p || typeof p !== 'object') continue
    participants[uid] = {
      uid,
      name: String((p as any).name || 'Thành viên'),
      email: String((p as any).email || ''),
      avatar: String((p as any).avatar || ''),
      joinedAt: Number((p as any).joinedAt || 0),
      muted: Boolean((p as any).muted),
      videoOff: Boolean((p as any).videoOff),
      screenSharing: Boolean((p as any).screenSharing)
    }
  }
  return {
    id,
    topicId: String(raw.topicId || 'general'),
    topicName: String(raw.topicName || 'Chung'),
    callType: raw.callType === 'video' ? 'video' : 'audio',
    status: raw.status === 'ended' ? 'ended' : raw.status === 'active' ? 'active' : 'ringing',
    startedByUid: String(raw.startedByUid || ''),
    startedByName: String(raw.startedByName || 'Thành viên'),
    startedByAvatar: String(raw.startedByAvatar || ''),
    startedAt: Number(raw.startedAt || 0),
    endedAt: raw.endedAt ? Number(raw.endedAt) : undefined,
    memberUids: raw.memberUids && typeof raw.memberUids === 'object' ? raw.memberUids : undefined,
    participants
  }
}

export function startCallGlobalWatcher(): void {
  const { user } = useFirebaseAuth()
  if (!user.value?.uid || unsubAllCalls) return

  const db = getDb()
  unsubAllCalls = onValue(
    dbRef(db, 'team_chat/calls'),
    (snap) => {
      const val = snap.exists() ? snap.val() : {}
      const now = Date.now()
      const myUid = user.value?.uid || ''
      const live: TeamCallDoc[] = []

      for (const [id, raw] of Object.entries(val || {})) {
        const c = normalizeCall(id, raw)
        if (!c || c.status === 'ended') continue
        if (now - c.startedAt > MAX_CALL_AGE_MS) continue
        if (Object.keys(c.participants).length === 0) continue
        // Private DM call: only visible to DM participants
        if (c.memberUids && myUid && !c.memberUids[myUid]) continue
        live.push(c)
      }

      live.sort((a, b) => b.startedAt - a.startedAt)
      callState.activeCalls = live

      if (callState.currentCall) {
        callState.incomingCall = null
        stopIncomingCallRingtone()
        // Never tear down a call that is currently transitioning/starting — attachCurrentCallListener owns call lifecycle
        if (activeTransitionCallId === callState.currentCall.id) return
        return
      }

      // Detect fresh incoming call started by another member
      const incoming = live.find(
        (c) =>
          c.startedByUid !== myUid &&
          !c.participants[myUid] &&
          !declinedCallIds.has(c.id) &&
          now - c.startedAt < 120_000
      )

      if (incoming) {
        const isBrandNew = callState.incomingCall?.id !== incoming.id
        callState.incomingCall = incoming
        if (isBrandNew) {
          startIncomingCallRingtone()
          if (document.hidden) {
            void showLocalSystemNotification({
              title:
                incoming.callType === 'video'
                  ? `${incoming.startedByName} đang gọi Video`
                  : `${incoming.startedByName} đang gọi thoại`,
              body: `Trong topic #${incoming.topicName} — Bấm để nghe máy`,
              topicId: incoming.topicId,
              callId: incoming.id,
              tag: `call-${incoming.id}`
            })
          }
        }
      } else {
        callState.incomingCall = null
        stopIncomingCallRingtone()
      }
    },
    (err) => console.warn('[TeamCall] watcher error:', err)
  )

  if (typeof window !== 'undefined') {
    window.addEventListener('beforeunload', handleWindowUnloadCall)
  }
}

function handleWindowUnloadCall(): void {
  const { user } = useFirebaseAuth()
  const uid = user.value?.uid
  const callId = callState.currentCall?.id
  if (uid && callId) {
    remove(dbRef(getDb(), `team_chat/calls/${callId}/participants/${uid}`)).catch(() => {})
  }
}

export function stopCallGlobalWatcher(): void {
  if (typeof unsubAllCalls === 'function') {
    unsubAllCalls()
    unsubAllCalls = null
  }
  if (typeof window !== 'undefined') {
    window.removeEventListener('beforeunload', handleWindowUnloadCall)
  }
  stopIncomingCallRingtone()
  void cleanupLocalCallSession(false)
  callState.activeCalls = []
  callState.incomingCall = null
}

async function acquireMediaStream(
  callType: 'audio' | 'video',
  facingMode: 'user' | 'environment' = 'user'
): Promise<{
  stream: MediaStream
  micMuted: boolean
  videoOff: boolean
  warning: string
}> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return {
      stream: new MediaStream(),
      micMuted: true,
      videoOff: true,
      warning:
        'Trình duyệt yêu cầu HTTPS (hoặc localhost) để bật Micro/Camera — đang tham gia chế độ chỉ nghe/xem.'
    }
  }

  if (callType === 'video') {
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: { facingMode, width: { ideal: 1280 }, height: { ideal: 720 } }
      })
      return { stream: s, micMuted: false, videoOff: false, warning: '' }
    } catch {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ audio: true, video: true })
        return { stream: s, micMuted: false, videoOff: false, warning: '' }
      } catch (videoErr: any) {
        // Fallback to audio-only when webcam is missing or locked by another browser tab
        try {
          const audioOnly = await navigator.mediaDevices.getUserMedia({ audio: true, video: false })
          const reason =
            videoErr?.name === 'NotAllowedError'
              ? 'Trình duyệt đang chặn quyền Camera'
              : 'Không tìm thấy Camera hoặc Camera đang được dùng bởi ứng dụng/tab khác'
          return {
            stream: audioOnly,
            micMuted: false,
            videoOff: true,
            warning: `${reason} — đang gọi bằng âm thanh.`
          }
        } catch (audioErr: any) {
          return {
            stream: new MediaStream(),
            micMuted: true,
            videoOff: true,
            warning: formatMediaWarning(audioErr)
          }
        }
      }
    }
  }

  // Audio call
  try {
    const s = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      video: false
    })
    return { stream: s, micMuted: false, videoOff: true, warning: '' }
  } catch (err: any) {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true, video: false })
      return { stream: s, micMuted: false, videoOff: true, warning: '' }
    } catch (err2: any) {
      return {
        stream: new MediaStream(),
        micMuted: true,
        videoOff: true,
        warning: formatMediaWarning(err2 || err)
      }
    }
  }
}

function formatMediaWarning(err: any): string {
  const name = err?.name || ''
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Bạn chưa cấp quyền Micro/Camera — đang ở chế độ chỉ nghe/xem. Hãy cấp quyền trên thanh địa chỉ rồi bấm "Bật lại Mic/Cam".'
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'Máy hiện không có Micro/Camera — bạn vẫn nghe và xem được đối phương.'
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Micro/Camera đang bị tab hoặc ứng dụng khác sử dụng — bạn vẫn nghe và xem được đối phương.'
  }
  return `Không mở được Micro/Camera (${err?.message || 'thiết bị bận'}) — đang ở chế độ chỉ nghe/xem.`
}

function startDurationTicker(startedAt: number): void {
  stopDurationTicker()
  const updateElapsed = () => {
    callState.elapsedSec = Math.max(0, Math.floor((Date.now() - startedAt) / 1000))
  }
  updateElapsed()
  callDurationTimer = window.setInterval(updateElapsed, 1000)
}

function stopDurationTicker(): void {
  if (callDurationTimer !== null) {
    window.clearInterval(callDurationTimer)
    callDurationTimer = null
  }
  callState.elapsedSec = 0
}

function closePeer(peerUid: string): void {
  const unsubs = peerUnsubs.get(peerUid)
  if (unsubs) {
    unsubs.forEach((u) => {
      try {
        u()
      } catch {}
    })
    peerUnsubs.delete(peerUid)
  }
  const pc = peerConnections.get(peerUid)
  if (pc) {
    try {
      pc.ontrack = null
      pc.onicecandidate = null
      pc.onconnectionstatechange = null
      pc.oniceconnectionstatechange = null
      pc.close()
    } catch {}
    peerConnections.delete(peerUid)
  }
  remoteStreamMap.delete(peerUid)
  addedCandidateKeys.delete(peerUid)
  peerOfferSeqMap.delete(peerUid)
  delete callState.remotePeers[peerUid]
}

function updateRemotePeerStreamReactivity(peerUid: string): void {
  const rs = remoteStreamMap.get(peerUid)
  const existing = callState.remotePeers[peerUid]
  if (!rs || !existing) return

  const liveTracks = rs.getTracks().filter((t) => t.readyState === 'live')
  const freshStream = new MediaStream(liveTracks)
  const hasVideo = liveTracks.some((t) => t.kind === 'video' && t.enabled)
  const hasAudio = liveTracks.some((t) => t.kind === 'audio')

  callState.remotePeers[peerUid] = {
    ...existing,
    stream: freshStream,
    hasVideo,
    hasAudio,
    trackVersion: existing.trackVersion + 1
  }
}

async function sendOfferToPeer(
  callId: string,
  myUid: string,
  peerUid: string,
  pc: RTCPeerConnection,
  iceRestart = false
): Promise<void> {
  if (pc.signalingState === 'closed') return
  const db = getDb()
  const pairKey = makePairKey(myUid, peerUid)
  const signalBase = `team_chat/calls/${callId}/signals/${pairKey}`
  try {
    const offer = await pc.createOffer({
      offerToReceiveAudio: true,
      offerToReceiveVideo: true,
      iceRestart
    })
    await pc.setLocalDescription(offer)
    const seq = Date.now() + Math.floor(Math.random() * 100)
    peerOfferSeqMap.set(peerUid, seq)
    await set(dbRef(db, `${signalBase}/offer`), {
      type: offer.type,
      sdp: offer.sdp,
      from: myUid,
      seq,
      ts: Date.now()
    })
  } catch (err) {
    console.warn('[TeamCall] sendOfferToPeer failed:', err)
  }
}

async function ensurePeerConnection(callId: string, myUid: string, peer: CallParticipant): Promise<void> {
  if (peer.uid === myUid) return

  // Always sync remote participant metadata (muted / videoOff / screenSharing)
  if (callState.remotePeers[peer.uid]) {
    callState.remotePeers[peer.uid] = {
      ...callState.remotePeers[peer.uid],
      name: peer.name,
      avatar: peer.avatar,
      muted: peer.muted,
      videoOff: peer.videoOff,
      screenSharing: Boolean(peer.screenSharing)
    }
  }

  if (peerConnections.has(peer.uid)) return

  const db = getDb()
  const pairKey = makePairKey(myUid, peer.uid)
  const isInitialOfferer = myUid < peer.uid
  const isPolite = !isInitialOfferer
  const pc = new RTCPeerConnection(RTC_CONFIG)
  peerConnections.set(peer.uid, pc)
  addedCandidateKeys.set(peer.uid, new Set())

  const remoteStream = new MediaStream()
  remoteStreamMap.set(peer.uid, remoteStream)

  callState.remotePeers[peer.uid] = {
    uid: peer.uid,
    name: peer.name,
    avatar: peer.avatar,
    muted: peer.muted,
    videoOff: peer.videoOff,
    screenSharing: Boolean(peer.screenSharing),
    stream: new MediaStream(),
    hasVideo: false,
    hasAudio: false,
    trackVersion: 0,
    connectionState: 'connecting'
  }

  // Always negotiate BOTH audio and video transceivers so upgrading audio->video or listen-only works seamlessly
  const curLocal = localStreamRef.value
  const localAudio = curLocal?.getAudioTracks().find((t) => t.readyState === 'live') || null
  const localVideo = curLocal?.getVideoTracks().find((t) => t.readyState === 'live') || null

  if (localAudio && curLocal) {
    pc.addTrack(localAudio, curLocal)
  } else {
    pc.addTransceiver('audio', { direction: 'recvonly' })
  }

  if (localVideo && curLocal) {
    pc.addTrack(localVideo, curLocal)
  } else {
    pc.addTransceiver('video', { direction: 'recvonly' })
  }

  pc.ontrack = (event) => {
    const incomingStream = event.streams[0]
    const tracksToAdd = incomingStream ? incomingStream.getTracks() : event.track ? [event.track] : []

    for (const t of tracksToAdd) {
      if (!remoteStream.getTracks().some((x) => x.id === t.id)) {
        remoteStream.addTrack(t)
        t.onunmute = () => updateRemotePeerStreamReactivity(peer.uid)
        t.onmute = () => updateRemotePeerStreamReactivity(peer.uid)
        t.onended = () => updateRemotePeerStreamReactivity(peer.uid)
      }
    }
    updateRemotePeerStreamReactivity(peer.uid)
  }

  pc.onicecandidate = (event) => {
    if (!event.candidate) return
    const candPath = `team_chat/calls/${callId}/signals/${pairKey}/candidates/${myUid}`
    push(dbRef(db, candPath), event.candidate.toJSON()).catch(() => {})
  }

  const syncConnState = () => {
    const st = pc.connectionState || pc.iceConnectionState || 'connecting'
    if (callState.remotePeers[peer.uid]) {
      callState.remotePeers[peer.uid] = {
        ...callState.remotePeers[peer.uid],
        connectionState: st
      }
    }
    if ((pc.connectionState === 'failed' || pc.iceConnectionState === 'failed') && isInitialOfferer) {
      void sendOfferToPeer(callId, myUid, peer.uid, pc, true)
    }
  }

  pc.onconnectionstatechange = syncConnState
  pc.oniceconnectionstatechange = syncConnState

  const unsubs: Array<() => void> = []
  const signalBase = `team_chat/calls/${callId}/signals/${pairKey}`
  const pendingIce: RTCIceCandidateInit[] = []

  const flushPendingIce = async () => {
    while (pendingIce.length > 0 && pc.remoteDescription) {
      const next = pendingIce.shift()
      if (next) {
        await pc.addIceCandidate(new RTCIceCandidate(next)).catch(() => {})
      }
    }
  }

  // Listen for remote ICE candidates
  const unsubIce = onValue(dbRef(db, `${signalBase}/candidates/${peer.uid}`), (snap) => {
    if (!snap.exists()) return
    const seen = addedCandidateKeys.get(peer.uid) || new Set()
    const val = snap.val()
    for (const [k, cand] of Object.entries(val || {})) {
      if (seen.has(k) || !cand) continue
      seen.add(k)
      if (pc.remoteDescription) {
        pc.addIceCandidate(new RTCIceCandidate(cand as RTCIceCandidateInit)).catch(() => {})
      } else {
        pendingIce.push(cand as RTCIceCandidateInit)
      }
    }
  })
  unsubs.push(unsubIce)

  // Listen for Offers from the OTHER peer (supports both initial handshake & mid-call renegotiation!)
  let lastHandledOfferSeq = 0
  const unsubOffer = onValue(dbRef(db, `${signalBase}/offer`), async (snap) => {
    if (!snap.exists() || pc.signalingState === 'closed') return
    const off = snap.val()
    if (!off?.sdp || off.from === myUid) return
    const seq = Number(off.seq || off.ts || 1)
    if (seq <= lastHandledOfferSeq) return

    try {
      const offerCollision = pc.signalingState !== 'stable'
      if (offerCollision && !isPolite) {
        return
      }
      lastHandledOfferSeq = seq
      if (offerCollision) {
        await pc.setLocalDescription({ type: 'rollback' })
      }
      await pc.setRemoteDescription(new RTCSessionDescription({ type: 'offer', sdp: off.sdp }))
      await flushPendingIce()
      const answer = await pc.createAnswer()
      await pc.setLocalDescription(answer)
      await set(dbRef(db, `${signalBase}/answer`), {
        type: answer.type,
        sdp: answer.sdp,
        from: myUid,
        seq,
        ts: Date.now()
      })
    } catch (err) {
      lastHandledOfferSeq = 0
      console.warn('[TeamCall] handleOffer/createAnswer failed:', err)
    }
  })
  unsubs.push(unsubOffer)

  // Listen for Answers from the OTHER peer to our offers
  let lastAppliedAnswerSeq = 0
  const unsubAnswer = onValue(dbRef(db, `${signalBase}/answer`), async (snap) => {
    if (!snap.exists() || pc.signalingState === 'closed') return
    const ans = snap.val()
    if (!ans?.sdp || ans.from === myUid) return
    const seq = Number(ans.seq || ans.ts || 1)
    if (seq <= lastAppliedAnswerSeq) return
    if (pc.signalingState !== 'have-local-offer') return

    try {
      lastAppliedAnswerSeq = seq
      await pc.setRemoteDescription(new RTCSessionDescription({ type: 'answer', sdp: ans.sdp }))
      await flushPendingIce()
    } catch (err) {
      lastAppliedAnswerSeq = 0
      console.warn('[TeamCall] setRemoteDescription(answer) failed:', err)
    }
  })
  unsubs.push(unsubAnswer)

  peerUnsubs.set(peer.uid, unsubs)

  if (isInitialOfferer) {
    await sendOfferToPeer(callId, myUid, peer.uid, pc, false)
  }
}

function attachCurrentCallListener(callId: string, myUid: string): void {
  if (typeof unsubCurrentCall === 'function') {
    unsubCurrentCall()
    unsubCurrentCall = null
  }
  const db = getDb()
  unsubCurrentCall = onValue(dbRef(db, `team_chat/calls/${callId}`), (snap) => {
    if (!snap.exists()) {
      if (activeTransitionCallId === callId) return
      void cleanupLocalCallSession(false)
      return
    }
    const updated = normalizeCall(callId, snap.val())
    if (!updated || updated.status === 'ended') {
      void cleanupLocalCallSession(false)
      return
    }
    callState.currentCall = updated

    // Connect to any new peers & clean up departed peers
    const activeUids = new Set(Object.keys(updated.participants))
    for (const existingPeerUid of Array.from(peerConnections.keys())) {
      if (!activeUids.has(existingPeerUid)) {
        closePeer(existingPeerUid)
      }
    }
    for (const peer of Object.values(updated.participants)) {
      if (peer.uid !== myUid) {
        void ensurePeerConnection(callId, myUid, peer)
      }
    }
  })
}

async function replaceTrackAndRenegotiate(
  kind: 'audio' | 'video',
  newTrack: MediaStreamTrack
): Promise<void> {
  const callId = callState.currentCall?.id
  const { user } = useFirebaseAuth()
  const myUid = user.value?.uid
  const stream = localStreamRef.value
  if (!callId || !myUid || !stream) return

  for (const [peerUid, pc] of peerConnections.entries()) {
    if (pc.signalingState === 'closed') continue
    const transceiver = pc
      .getTransceivers()
      .find((t) => t.sender.track?.kind === kind || t.receiver.track?.kind === kind)
    if (transceiver) {
      const needsRenegotiate = transceiver.direction !== 'sendrecv' && transceiver.direction !== 'sendonly'
      transceiver.direction = 'sendrecv'
      await transceiver.sender.replaceTrack(newTrack)
      if (needsRenegotiate) {
        await sendOfferToPeer(callId, myUid, peerUid, pc, false)
      }
    } else {
      pc.addTrack(newTrack, stream)
      await sendOfferToPeer(callId, myUid, peerUid, pc, false)
    }
  }
}

export async function startCall(
  topicId: string,
  topicName: string,
  callType: 'audio' | 'video',
  memberUids?: Record<string, boolean>
): Promise<void> {
  const { user } = useFirebaseAuth()
  if (!user.value) throw new Error('Bạn chưa đăng nhập.')
  if (callState.currentCall) throw new Error('Bạn đang ở trong một cuộc gọi khác.')

  callState.connecting = true
  callState.callError = ''
  callState.autoplayBlocked = false
  callState.facingMode = 'user'
  callState.screenSharing = false
  callState.minimized = false

  try {
    const media = await acquireMediaStream(callType, 'user')
    callState.micMuted = media.micMuted
    callState.videoOff = media.videoOff
    callState.callError = media.warning
    refreshLocalStreamState(media.stream)

    const db = getDb()
    const newCallRef = push(dbRef(db, 'team_chat/calls'))
    const callId = newCallRef.key || `call_${Date.now()}`
    const now = Date.now()
    activeTransitionCallId = callId

    const me: CallParticipant = {
      uid: user.value.uid,
      name: user.value.displayName || user.value.email,
      email: user.value.email,
      avatar: user.value.photoURL || '',
      joinedAt: now,
      muted: callState.micMuted,
      videoOff: callState.videoOff
    }

    const callDoc: TeamCallDoc = {
      id: callId,
      topicId,
      topicName,
      callType,
      status: 'ringing',
      startedByUid: user.value.uid,
      startedByName: me.name,
      startedByAvatar: me.avatar,
      startedAt: now,
      ...(memberUids ? { memberUids } : {}),
      participants: {
        [me.uid]: me
      }
    }

    // Open Call Room immediately so UI responds instantaneously
    callState.currentCall = callDoc
    startDurationTicker(now)

    await set(newCallRef, callDoc)
    attachCurrentCallListener(callId, me.uid)
    activeTransitionCallId = null

    // Log call card into topic chat
    await sendTopicMessage({
      topicId,
      topicName,
      text:
        callType === 'video'
          ? `${me.name} đã bắt đầu cuộc gọi Video`
          : `${me.name} đã bắt đầu cuộc gọi thoại`,
      isAgent: false,
      type: 'call',
      callMeta: {
        callId,
        callType,
        status: 'started'
      }
    }).catch(() => {})

    // Send high-priority FCM push so phones ring even when screen is off
    void triggerServerPushNotification({
      title:
        callType === 'video'
          ? `${me.name} đang gọi Video`
          : `${me.name} đang gọi thoại`,
      body: memberUids
        ? 'Cuộc gọi riêng tư — Chạm để tham gia ngay'
        : `Topic #${topicName} — Chạm để tham gia ngay`,
      topicId,
      callId,
      callType,
      recipientUids: memberUids ? Object.keys(memberUids) : undefined
    })
  } catch (err: any) {
    activeTransitionCallId = null
    callState.callError = err?.message || 'Không thể bắt đầu cuộc gọi.'
    await cleanupLocalCallSession(false)
    throw err
  } finally {
    callState.connecting = false
  }
}

export async function joinCall(call: TeamCallDoc): Promise<void> {
  const { user } = useFirebaseAuth()
  if (!user.value) throw new Error('Bạn chưa đăng nhập.')
  stopIncomingCallRingtone()
  callState.incomingCall = null

  if (callState.currentCall?.id === call.id) {
    callState.minimized = false
    return
  }
  if (callState.currentCall) {
    await leaveOrEndCall()
  }

  callState.connecting = true
  callState.callError = ''
  callState.autoplayBlocked = false
  callState.facingMode = 'user'
  callState.screenSharing = false
  callState.minimized = false
  activeTransitionCallId = call.id

  try {
    const media = await acquireMediaStream(call.callType, 'user')
    callState.micMuted = media.micMuted
    callState.videoOff = media.videoOff
    callState.callError = media.warning
    refreshLocalStreamState(media.stream)

    const now = Date.now()
    const me: CallParticipant = {
      uid: user.value.uid,
      name: user.value.displayName || user.value.email,
      email: user.value.email,
      avatar: user.value.photoURL || '',
      joinedAt: now,
      muted: callState.micMuted,
      videoOff: callState.videoOff
    }

    callState.currentCall = {
      ...call,
      status: 'active',
      participants: { ...call.participants, [me.uid]: me }
    }
    startDurationTicker(call.startedAt || now)

    const db = getDb()
    await update(dbRef(db, `team_chat/calls/${call.id}`), {
      status: 'active',
      [`participants/${me.uid}`]: me
    })

    attachCurrentCallListener(call.id, me.uid)
    activeTransitionCallId = null
  } catch (err: any) {
    activeTransitionCallId = null
    callState.callError = err?.message || 'Không thể tham gia cuộc gọi.'
    await cleanupLocalCallSession(false)
    throw err
  } finally {
    callState.connecting = false
  }
}

export async function retryMediaPermissions(): Promise<void> {
  if (!callState.currentCall) return
  const wantedType = callState.currentCall.callType
  const media = await acquireMediaStream(wantedType, callState.facingMode)
  callState.callError = media.warning

  const existing = localStreamRef.value || new MediaStream()
  const newAudio = media.stream.getAudioTracks()[0]
  const newVideo = media.stream.getVideoTracks()[0]

  if (newAudio) {
    existing.getAudioTracks().forEach((t) => {
      t.stop()
      existing.removeTrack(t)
    })
    existing.addTrack(newAudio)
    callState.micMuted = false
  }
  if (newVideo) {
    existing.getVideoTracks().forEach((t) => {
      t.stop()
      existing.removeTrack(t)
    })
    existing.addTrack(newVideo)
    callState.videoOff = false
  }

  refreshLocalStreamState(existing)
  if (newAudio) await replaceTrackAndRenegotiate('audio', newAudio)
  if (newVideo) await replaceTrackAndRenegotiate('video', newVideo)

  const { user } = useFirebaseAuth()
  if (user.value) {
    update(dbRef(getDb(), `team_chat/calls/${callState.currentCall.id}/participants/${user.value.uid}`), {
      muted: callState.micMuted,
      videoOff: callState.videoOff
    }).catch(() => {})
  }
}

export function declineIncomingCall(): void {
  if (callState.incomingCall) {
    declinedCallIds.add(callState.incomingCall.id)
    callState.incomingCall = null
  }
  stopIncomingCallRingtone()
}

export async function toggleCallMic(): Promise<void> {
  const stream = localStreamRef.value || new MediaStream()
  const audioTracks = stream.getAudioTracks().filter((t) => t.readyState === 'live')

  if (audioTracks.length === 0) {
    // Try acquiring microphone now
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        callState.callError = 'Trình duyệt yêu cầu HTTPS để bật Micro.'
        return
      }
      const micStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false })
      const newTrack = micStream.getAudioTracks()[0]
      if (newTrack) {
        stream.addTrack(newTrack)
        refreshLocalStreamState(stream)
        await replaceTrackAndRenegotiate('audio', newTrack)
        callState.micMuted = false
        callState.callError = ''
      }
    } catch (err: any) {
      callState.callError = formatMediaWarning(err)
      return
    }
  } else {
    const nextMuted = !callState.micMuted
    audioTracks.forEach((t) => {
      t.enabled = !nextMuted
    })
    callState.micMuted = nextMuted
  }

  const { user } = useFirebaseAuth()
  if (callState.currentCall && user.value) {
    update(dbRef(getDb(), `team_chat/calls/${callState.currentCall.id}/participants/${user.value.uid}`), {
      muted: callState.micMuted
    }).catch(() => {})
  }
}

export async function toggleCallCamera(): Promise<void> {
  const stream = localStreamRef.value || new MediaStream()
  const videoTracks = stream.getVideoTracks().filter((t) => t.readyState === 'live')

  if (videoTracks.length === 0) {
    // Upgrade audio/listen-only call to video call on the fly
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        callState.callError = 'Trình duyệt yêu cầu HTTPS để bật Camera.'
        return
      }
      const camStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: callState.facingMode },
        audio: false
      })
      const newTrack = camStream.getVideoTracks()[0]
      if (newTrack) {
        stream.addTrack(newTrack)
        callState.videoOff = false
        callState.callError = ''
        refreshLocalStreamState(stream)
        await replaceTrackAndRenegotiate('video', newTrack)
      }
    } catch (err: any) {
      callState.callError = formatMediaWarning(err)
      return
    }
  } else {
    const nextOff = !callState.videoOff
    videoTracks.forEach((t) => {
      t.enabled = !nextOff
    })
    callState.videoOff = nextOff
    refreshLocalStreamState(stream)
  }

  const { user } = useFirebaseAuth()
  if (callState.currentCall && user.value) {
    update(dbRef(getDb(), `team_chat/calls/${callState.currentCall.id}/participants/${user.value.uid}`), {
      videoOff: callState.videoOff
    }).catch(() => {})
  }
}

export async function switchCallCameraFacing(): Promise<void> {
  const stream = localStreamRef.value
  if (!stream || callState.videoOff || !navigator.mediaDevices?.getUserMedia) return
  const nextFacing = callState.facingMode === 'user' ? 'environment' : 'user'
  try {
    const newCam = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: nextFacing },
      audio: false
    })
    const newTrack = newCam.getVideoTracks()[0]
    if (!newTrack) return

    stream.getVideoTracks().forEach((oldTrack) => {
      oldTrack.stop()
      stream.removeTrack(oldTrack)
    })
    stream.addTrack(newTrack)
    callState.facingMode = nextFacing
    refreshLocalStreamState(stream)
    await replaceTrackAndRenegotiate('video', newTrack)
  } catch {
    callState.callError = 'Thiết bị không hỗ trợ đổi camera trước/sau.'
  }
}

export async function toggleCallScreenShare(): Promise<void> {
  const stream = localStreamRef.value || new MediaStream()
  if (!navigator.mediaDevices?.getDisplayMedia) return
  const { user } = useFirebaseAuth()

  if (callState.screenSharing && screenTrack) {
    screenTrack.stop()
    stream.removeTrack(screenTrack)
    screenTrack = null
    callState.screenSharing = false
    callState.videoOff = true
    refreshLocalStreamState(stream)
    if (callState.currentCall && user.value) {
      update(dbRef(getDb(), `team_chat/calls/${callState.currentCall.id}/participants/${user.value.uid}`), {
        screenSharing: false,
        videoOff: true
      }).catch(() => {})
    }
    if (callState.currentCall?.callType === 'video') {
      await toggleCallCamera()
    }
    return
  }

  try {
    const display = await navigator.mediaDevices.getDisplayMedia({
      video: { cursor: 'always' } as MediaTrackConstraints,
      audio: false
    })
    const track = display.getVideoTracks()[0]
    if (!track) return
    screenTrack = track
    callState.screenSharing = true
    callState.videoOff = false

    stream.getVideoTracks().forEach((oldVideo) => {
      oldVideo.stop()
      stream.removeTrack(oldVideo)
    })
    stream.addTrack(track)
    refreshLocalStreamState(stream)
    await replaceTrackAndRenegotiate('video', track)

    if (callState.currentCall && user.value) {
      update(dbRef(getDb(), `team_chat/calls/${callState.currentCall.id}/participants/${user.value.uid}`), {
        videoOff: false,
        screenSharing: true
      }).catch(() => {})
    }

    track.onended = () => {
      if (callState.screenSharing) {
        void toggleCallScreenShare()
      }
    }
  } catch {}
}

export function setCallAutoplayBlocked(blocked: boolean): void {
  callState.autoplayBlocked = blocked
}

async function cleanupLocalCallSession(notifyRemote: boolean): Promise<void> {
  const activeCall = callState.currentCall
  const duration = callState.elapsedSec
  const { user } = useFirebaseAuth()
  const myUid = user.value?.uid

  activeTransitionCallId = null

  if (typeof unsubCurrentCall === 'function') {
    unsubCurrentCall()
    unsubCurrentCall = null
  }
  stopDurationTicker()
  stopIncomingCallRingtone()

  for (const peerUid of Array.from(peerConnections.keys())) {
    closePeer(peerUid)
  }

  if (screenTrack) {
    try {
      screenTrack.stop()
    } catch {}
    screenTrack = null
  }

  if (localStreamRef.value) {
    localStreamRef.value.getTracks().forEach((t) => {
      try {
        t.stop()
      } catch {}
    })
  }
  refreshLocalStreamState(null)

  callState.currentCall = null
  callState.screenSharing = false
  callState.minimized = false
  callState.connecting = false
  callState.autoplayBlocked = false

  if (notifyRemote && activeCall && myUid) {
    const db = getDb()
    const remainingOthers = Object.keys(activeCall.participants || {}).filter((u) => u !== myUid)
    await remove(dbRef(db, `team_chat/calls/${activeCall.id}/participants/${myUid}`)).catch(() => {})
    if (remainingOthers.length === 0) {
      await update(dbRef(db, `team_chat/calls/${activeCall.id}`), {
        status: 'ended',
        endedAt: Date.now()
      }).catch(() => {})
      const mins = Math.floor(duration / 60)
      const secs = duration % 60
      const formattedDur = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
      await sendTopicMessage({
        topicId: activeCall.topicId,
        topicName: activeCall.topicName,
        text:
          activeCall.callType === 'video'
            ? `Cuộc gọi Video đã kết thúc (${formattedDur})`
            : `Cuộc gọi thoại đã kết thúc (${formattedDur})`,
        isAgent: false,
        type: 'call',
        callMeta: {
          callId: activeCall.id,
          callType: activeCall.callType,
          status: 'ended',
          durationSec: duration
        }
      }).catch(() => {})
    }
  }
}

export async function endStaleCallById(callId: string): Promise<void> {
  if (!callId) return
  await update(dbRef(getDb(), `team_chat/calls/${callId}`), {
    status: 'ended',
    endedAt: Date.now()
  }).catch(() => {})
}

export async function leaveOrEndCall(): Promise<void> {
  await cleanupLocalCallSession(true)
}

export function useTeamChatCall() {
  return {
    activeCalls: computed(() => callState.activeCalls),
    currentCall: computed(() => callState.currentCall),
    incomingCall: computed(() => callState.incomingCall),
    localStream: localStreamRef,
    localStreamVersion: computed(() => callState.localStreamVersion),
    hasLocalAudio: computed(() => callState.hasLocalAudio),
    hasLocalVideo: computed(() => callState.hasLocalVideo),
    remotePeers: computed(() => Object.values(callState.remotePeers)),
    micMuted: computed(() => callState.micMuted),
    videoOff: computed(() => callState.videoOff),
    screenSharing: computed(() => callState.screenSharing),
    minimized: computed({
      get: () => callState.minimized,
      set: (v: boolean) => {
        callState.minimized = v
      }
    }),
    connecting: computed(() => callState.connecting),
    callError: computed(() => callState.callError),
    autoplayBlocked: computed(() => callState.autoplayBlocked),
    elapsedSec: computed(() => callState.elapsedSec),
    startCall,
    joinCall,
    endStaleCallById,
    retryMediaPermissions,
    declineIncomingCall,
    toggleCallMic,
    toggleCallCamera,
    switchCallCameraFacing,
    toggleCallScreenShare,
    setCallAutoplayBlocked,
    leaveOrEndCall
  }
}
