import { getParamsForCondition } from '../cycle/physiology';
import { ApPerturbationId, GuytonScenarioId } from '../cycle/step1Physiology';
import { CycleConditionId, HemodynamicParams } from '../cycle/types';
import { detectDeviceLabel, getFirebaseConfig, getOrCreateClientId } from './syncConfig';

const CHANNEL_NAME = 'cardiac-cycle-classroom-live';
const LOCAL_ROOM_PREFIX = 'cardiac_room_';
const LOCAL_PRES_PREFIX = 'cardiac_pres_';

export type OrientTab = 'ap' | 'starling' | 'guyton' | 'phases' | 'hemodynamics';

export interface LivePointer {
  xPct: number;
  yPct: number;
  targetId: string;
  ts: number;
}

export interface PinnedAnnotation {
  id: string;
  xPct: number;
  yPct: number;
  text: string;
}

export interface ClassroomRoomState {
  mode: 'orient' | 'case';
  orientTab: OrientTab;
  orientApPerturbation: ApPerturbationId;
  orientGuytonScenario: GuytonScenarioId;
  orientPhaseU: number;
  orientParams: HemodynamicParams;
  caseId: string;
  customConditionId: CycleConditionId | null;
  casePhaseU: number;
  caseStage: 0 | 1 | 2;
  pollStatus: 'open' | 'closed' | 'revealed';
  pacingMode: 'instructor' | 'free';
  showNormalGhost: boolean;
  livePointer: LivePointer | null;
  annotations: Record<string, PinnedAnnotation[]>;
  spotlightReasoningId: string | null;
  updatedAt: number;
}

export interface VoteRecord {
  choice: string;
  reasoning: string;
  studentName: string;
  ts: number;
}

export interface StudentProgressRecord {
  clientId: string;
  name: string;
  device: string;
  joinedAt: number;
  lastActiveAt: number;
  votes: Record<string, { choice: string; isCorrect: boolean; hasReasoning: boolean; ts: number }>;
}

export interface PresenceEntry {
  id: string;
  role: 'instructor' | 'student';
  name: string;
  device: string;
  lastSeen: number;
}

export interface RoomData {
  code: string;
  state: ClassroomRoomState;
  polls: Record<string, { votes?: Record<string, VoteRecord> }>;
  analytics: Record<string, StudentProgressRecord>;
  presence: Record<string, Omit<PresenceEntry, 'id'>>;
}

export interface RoomSnapshot {
  connected: boolean;
  roomCode: string | null;
  transport: 'firebase' | 'local';
  state: ClassroomRoomState;
  polls: Record<string, { votes?: Record<string, VoteRecord> }>;
  analytics: Record<string, StudentProgressRecord>;
  studentCount: number;
  students: PresenceEntry[];
}

export interface VoteSummary {
  counts: Record<string, number>;
  total: number;
  entries: Array<{ id: string; choice: string; reasoning: string; studentName: string; ts: number }>;
  myVote: VoteRecord | null;
}

export function generateRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
}

export function defaultRoomState(): ClassroomRoomState {
  return {
    mode: 'case',
    orientTab: 'ap',
    orientApPerturbation: 'normal',
    orientGuytonScenario: 'normal',
    orientPhaseU: 0.14,
    orientParams: getParamsForCondition('normal'),
    caseId: 'case-1',
    customConditionId: null,
    casePhaseU: 0.28,
    caseStage: 0,
    pollStatus: 'open',
    pacingMode: 'instructor',
    showNormalGhost: false,
    livePointer: null,
    annotations: {},
    spotlightReasoningId: null,
    updatedAt: Date.now(),
  };
}

function defaultRoomData(code: string): RoomData {
  return {
    code,
    state: defaultRoomState(),
    polls: {},
    analytics: {},
    presence: {},
  };
}

function csvCell(val: unknown): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function buildAnalyticsCsv(records: StudentProgressRecord[]): string {
  const header = ['Student Name', 'Client ID', 'Device', 'Cases Voted', 'Correct', 'Accuracy %', 'Reasoning Notes', 'Last Active'];
  const rows = records.map((r) => {
    const votes = Object.values(r.votes || {});
    const total = votes.length;
    const correct = votes.filter((v) => v.isCorrect).length;
    const reasons = votes.filter((v) => v.hasReasoning).length;
    const acc = total > 0 ? Math.round((correct / total) * 100) : 0;
    return [r.name, r.clientId, r.device, total, correct, `${acc}%`, reasons, new Date(r.lastActiveAt).toISOString()]
      .map(csvCell)
      .join(',');
  });
  return [header.map(csvCell).join(','), ...rows].join('\n');
}

export class RoomSession {
  roomCode: string | null = null;
  role: 'instructor' | 'student' = 'student';
  clientId: string | null = null;
  displayName = 'Student';
  transport: 'firebase' | 'local' = 'local';

  private listeners = new Set<(snap: RoomSnapshot) => void>();
  private unsubscribers: Array<() => void> = [];
  private channel: BroadcastChannel | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private roomData: RoomData | null = null;
  private localPresence: Record<string, Omit<PresenceEntry, 'id'>> = {};
  private memoryRooms = new Map<string, RoomData>();
  private lastEmitSig: string | null = null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private db: any = null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private fbMod: any = null;

  subscribe(fn: (snap: RoomSnapshot) => void): () => void {
    this.listeners.add(fn);
    if (this.roomData) fn(this.getSnapshot());
    return () => {
      this.listeners.delete(fn);
    };
  }

  private computeSig(snap: RoomSnapshot): string {
    const cleanState = { ...snap.state, updatedAt: 0 };
    const studentSig = snap.students.map((s) => `${s.id}:${s.name}`).sort().join(',');
    return JSON.stringify({
      connected: snap.connected,
      roomCode: snap.roomCode,
      transport: snap.transport,
      state: cleanState,
      polls: snap.polls,
      analytics: snap.analytics,
      studentSig,
    });
  }

  private emit(force = false): void {
    const snap = this.getSnapshot();
    const sig = this.computeSig(snap);
    if (!force && sig === this.lastEmitSig) return;
    this.lastEmitSig = sig;
    this.listeners.forEach((fn) => fn(snap));
  }

  getSnapshot(): RoomSnapshot {
    const rawPresence =
      this.transport === 'local' ? this.localPresence : this.roomData?.presence || {};
    const now = Date.now();
    const activeStudents: PresenceEntry[] = Object.entries(rawPresence)
      .filter(
        ([, p]) =>
          p &&
          p.role === 'student' &&
          (this.transport === 'firebase' || now - (p.lastSeen || 0) < 45000)
      )
      .map(([id, p]) => ({ id, ...p }));

    return {
      connected: Boolean(this.roomCode),
      roomCode: this.roomCode,
      transport: this.transport,
      state: { ...defaultRoomState(), ...(this.roomData?.state || {}) },
      polls: this.roomData?.polls || {},
      analytics: this.roomData?.analytics || {},
      studentCount: activeStudents.length,
      students: activeStudents,
    };
  }

  getVoteSummary(caseId: string, choices: string[] = []): VoteSummary {
    const votesMap = this.roomData?.polls?.[caseId]?.votes || {};
    const counts: Record<string, number> = {};
    choices.forEach((c) => {
      counts[c] = 0;
    });
    const entries: VoteSummary['entries'] = [];
    Object.entries(votesMap).forEach(([studentId, v]) => {
      if (!v || !v.choice) return;
      counts[v.choice] = (counts[v.choice] || 0) + 1;
      entries.push({
        id: studentId,
        choice: v.choice,
        reasoning: v.reasoning || '',
        studentName: v.studentName || 'Anonymous',
        ts: v.ts || 0,
      });
    });
    entries.sort((a, b) => b.ts - a.ts);
    const myVote = this.clientId ? votesMap[this.clientId] || null : null;
    return { counts, total: entries.length, entries, myVote };
  }

  private async initFirebase(): Promise<boolean> {
    const cfg = getFirebaseConfig();
    if (!cfg) return false;
    try {
      const [{ initializeApp, getApps }, dbMod] = await Promise.all([
        import('firebase/app'),
        import('firebase/database'),
      ]);
      const current = getApps().find((a) => a.name === 'cardiac-classroom');
      const app = current || initializeApp(cfg, 'cardiac-classroom');
      this.db = dbMod.getDatabase(app);
      this.fbMod = dbMod;
      this.transport = 'firebase';
      return true;
    } catch {
      this.transport = 'local';
      return false;
    }
  }

  async connect(
    code: string,
    role: 'instructor' | 'student' = 'student',
    displayName = 'Student',
    createIfMissing = false
  ): Promise<RoomSnapshot> {
    this.disconnect();
    const cleanCode = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!cleanCode) throw new Error('Please enter a valid room code.');

    this.roomCode = cleanCode;
    this.role = role;
    this.displayName = displayName.trim() || (role === 'instructor' ? 'Instructor' : 'Student');
    this.clientId = getOrCreateClientId(role === 'instructor' ? 'inst' : 'stu');
    this.lastEmitSig = null;

    const fbReady = await this.initFirebase();
    if (fbReady) await this.connectFirebase(cleanCode, createIfMissing);
    else this.connectLocal(cleanCode, createIfMissing);
    return this.getSnapshot();
  }

  private async connectFirebase(code: string, createIfMissing: boolean): Promise<void> {
    const { ref, onValue, set, get, onDisconnect } = this.fbMod;
    const roomRef = ref(this.db, `rooms/${code}`);
    const stateRef = ref(this.db, `rooms/${code}/state`);

    if (createIfMissing) {
      const snap = await get(stateRef);
      if (!snap.exists()) await set(stateRef, defaultRoomState());
    } else {
      const snap = await get(roomRef);
      this.roomData = snap.val() || defaultRoomData(code);
    }

    const presRef = ref(this.db, `rooms/${code}/presence/${this.clientId}`);
    await set(presRef, {
      role: this.role,
      name: this.displayName,
      device: detectDeviceLabel(),
      lastSeen: Date.now(),
    });
    onDisconnect(presRef).remove();

    if (this.role === 'student' && this.clientId) {
      const aRef = ref(this.db, `rooms/${code}/analytics/${this.clientId}`);
      const existingSnap = await get(aRef);
      const existing = existingSnap.exists() ? existingSnap.val() : null;
      await set(aRef, {
        clientId: this.clientId,
        name: this.displayName,
        device: detectDeviceLabel(),
        joinedAt: existing?.joinedAt || Date.now(),
        lastActiveAt: Date.now(),
        votes: existing?.votes || {},
      });
    }

    const unsub = onValue(roomRef, (snapshot: { val: () => RoomData | null }) => {
      this.roomData = snapshot.val() || defaultRoomData(code);
      this.emit();
    });
    this.unsubscribers.push(unsub);
  }

  private readLocalRoom(code: string): RoomData | null {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const raw = window.localStorage.getItem(LOCAL_ROOM_PREFIX + code);
        return raw ? (JSON.parse(raw) as RoomData) : null;
      }
    } catch {
      // ignore
    }
    return this.memoryRooms.get(code) ?? null;
  }

  private writeLocalRoom(data: RoomData): void {
    if (!this.roomCode) return;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(LOCAL_ROOM_PREFIX + this.roomCode, JSON.stringify(data));
      }
    } catch {
      // ignore
    }
    this.memoryRooms.set(this.roomCode, data);
    this.roomData = data;
    if (this.channel) this.channel.postMessage({ type: 'room_update', code: this.roomCode, data });
    this.emit();
  }

  private readLocalPresence(code: string): Record<string, Omit<PresenceEntry, 'id'>> {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const raw = window.localStorage.getItem(LOCAL_PRES_PREFIX + code);
        return raw ? (JSON.parse(raw) as Record<string, Omit<PresenceEntry, 'id'>>) : {};
      }
    } catch {
      // ignore
    }
    return {};
  }

  private writeLocalPresence(
    code: string,
    pres: Record<string, Omit<PresenceEntry, 'id'>>,
    broadcast = true
  ): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(LOCAL_PRES_PREFIX + code, JSON.stringify(pres));
      }
    } catch {
      // ignore
    }
    this.localPresence = pres;
    if (broadcast && this.channel) this.channel.postMessage({ type: 'presence_update', code, pres });
    this.emit();
  }

  private connectLocal(code: string, createIfMissing: boolean): void {
    this.transport = 'local';
    let existing = this.readLocalRoom(code);
    if (!existing) {
      existing = defaultRoomData(code);
      if (createIfMissing || this.role === 'instructor') {
        try {
          if (typeof window !== 'undefined' && window.localStorage) {
            window.localStorage.setItem(LOCAL_ROOM_PREFIX + code, JSON.stringify(existing));
          }
        } catch {
          // ignore
        }
        this.memoryRooms.set(code, existing);
      }
    }
    this.roomData = existing;
    this.localPresence = this.readLocalPresence(code);

    if (this.role === 'student' && this.clientId) {
      const cur = this.readLocalRoom(code) || existing;
      cur.analytics = cur.analytics || {};
      const prev = cur.analytics[this.clientId];
      cur.analytics[this.clientId] = {
        clientId: this.clientId,
        name: this.displayName,
        device: detectDeviceLabel(),
        joinedAt: prev?.joinedAt || Date.now(),
        lastActiveAt: Date.now(),
        votes: prev?.votes || {},
      };
      this.writeLocalRoom(cur);
    }

    const writePresence = (isHeartbeat = false) => {
      if (!this.clientId) return;
      const curPres = this.readLocalPresence(code);
      const had = Boolean(curPres[this.clientId]);
      curPres[this.clientId] = {
        role: this.role,
        name: this.displayName,
        device: detectDeviceLabel(),
        lastSeen: Date.now(),
      };
      if (!isHeartbeat || !had) {
        this.writeLocalPresence(code, curPres, true);
      } else {
        try {
          if (typeof window !== 'undefined' && window.localStorage) {
            window.localStorage.setItem(LOCAL_PRES_PREFIX + code, JSON.stringify(curPres));
          }
        } catch {
          // ignore
        }
        this.localPresence = curPres;
      }
    };

    writePresence(false);
    if (typeof setInterval !== 'undefined') {
      this.heartbeatTimer = setInterval(() => writePresence(true), 12000);
    }

    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel(CHANNEL_NAME);
      this.channel.onmessage = (ev) => {
        if (ev.data?.code !== this.roomCode) return;
        if (ev.data?.type === 'room_update') {
          this.roomData = ev.data.data;
          this.emit();
        } else if (ev.data?.type === 'presence_update') {
          this.localPresence = ev.data.pres || {};
          this.emit();
        }
      };
    }

    if (typeof window !== 'undefined') {
      const onStorage = (ev: StorageEvent) => {
        if (ev.key === LOCAL_ROOM_PREFIX + this.roomCode && ev.newValue) {
          try {
            this.roomData = JSON.parse(ev.newValue) as RoomData;
            this.emit();
          } catch {
            // ignore
          }
        } else if (ev.key === LOCAL_PRES_PREFIX + this.roomCode && ev.newValue) {
          try {
            this.localPresence = JSON.parse(ev.newValue) as Record<string, Omit<PresenceEntry, 'id'>>;
            this.emit();
          } catch {
            // ignore
          }
        }
      };
      window.addEventListener('storage', onStorage);
      this.unsubscribers.push(() => window.removeEventListener('storage', onStorage));
    }

    this.emit(true);
  }

  disconnect(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.transport === 'local' && this.roomCode && this.clientId) {
      const curPres = this.readLocalPresence(this.roomCode);
      if (curPres[this.clientId]) {
        delete curPres[this.clientId];
        this.writeLocalPresence(this.roomCode, curPres, true);
      }
    }
    if (this.channel) {
      this.channel.close();
      this.channel = null;
    }
    this.unsubscribers.forEach((fn) => {
      try {
        fn();
      } catch {
        // ignore
      }
    });
    this.unsubscribers = [];
    this.roomCode = null;
    this.roomData = null;
    this.localPresence = {};
    this.lastEmitSig = null;
    this.emit(true);
  }

  async updateRoomState(patch: Partial<ClassroomRoomState>): Promise<void> {
    if (!this.roomCode) return;
    const nextState: ClassroomRoomState = {
      ...(this.roomData?.state || defaultRoomState()),
      ...patch,
      updatedAt: Date.now(),
    };
    if (this.transport === 'firebase' && this.fbMod) {
      const { ref, update } = this.fbMod;
      await update(ref(this.db, `rooms/${this.roomCode}/state`), nextState);
    } else {
      const cur = this.readLocalRoom(this.roomCode) || defaultRoomData(this.roomCode);
      cur.state = nextState;
      this.writeLocalRoom(cur);
    }
  }

  async submitVote(
    caseId: string,
    choice: string,
    reasoning = '',
    studentName = 'Student',
    isCorrect = false
  ): Promise<void> {
    if (!this.roomCode || !this.clientId) return;
    const trimmedReason = reasoning.trim();
    const payload: VoteRecord = {
      choice,
      reasoning: trimmedReason,
      studentName: studentName.trim() || 'Student',
      ts: Date.now(),
    };

    if (this.transport === 'firebase' && this.fbMod) {
      const { ref, set, get } = this.fbMod;
      await set(ref(this.db, `rooms/${this.roomCode}/polls/${caseId}/votes/${this.clientId}`), payload);
      const aRef = ref(this.db, `rooms/${this.roomCode}/analytics/${this.clientId}`);
      const snap = await get(aRef);
      const curA: StudentProgressRecord = snap.exists()
        ? snap.val()
        : {
            clientId: this.clientId,
            name: payload.studentName,
            device: detectDeviceLabel(),
            joinedAt: Date.now(),
            lastActiveAt: Date.now(),
            votes: {},
          };
      curA.lastActiveAt = Date.now();
      curA.name = payload.studentName;
      curA.votes = curA.votes || {};
      curA.votes[caseId] = { choice, isCorrect, hasReasoning: Boolean(trimmedReason), ts: payload.ts };
      await set(aRef, curA);
    } else {
      const cur = this.readLocalRoom(this.roomCode) || defaultRoomData(this.roomCode);
      cur.polls = cur.polls || {};
      cur.polls[caseId] = cur.polls[caseId] || { votes: {} };
      cur.polls[caseId].votes = cur.polls[caseId].votes || {};
      cur.polls[caseId].votes[this.clientId] = payload;

      cur.analytics = cur.analytics || {};
      const curA = cur.analytics[this.clientId] || {
        clientId: this.clientId,
        name: payload.studentName,
        device: detectDeviceLabel(),
        joinedAt: Date.now(),
        lastActiveAt: Date.now(),
        votes: {},
      };
      curA.name = payload.studentName;
      curA.lastActiveAt = Date.now();
      curA.votes = curA.votes || {};
      curA.votes[caseId] = { choice, isCorrect, hasReasoning: Boolean(trimmedReason), ts: payload.ts };
      cur.analytics[this.clientId] = curA;

      this.writeLocalRoom(cur);
    }
  }

  async resetPoll(caseId: string): Promise<void> {
    if (!this.roomCode) return;
    if (this.transport === 'firebase' && this.fbMod) {
      const { ref, remove } = this.fbMod;
      await remove(ref(this.db, `rooms/${this.roomCode}/polls/${caseId}`));
    } else {
      const cur = this.readLocalRoom(this.roomCode) || defaultRoomData(this.roomCode);
      if (cur.polls) delete cur.polls[caseId];
      this.writeLocalRoom(cur);
    }
  }

  async simulateVotes(
    caseId: string,
    demoDist: Partial<Record<string, number>>,
    sampleReasonings: Partial<Record<string, string>> = {}
  ): Promise<void> {
    if (!this.roomCode) return;
    const simulatedVotes: Record<string, VoteRecord> = {};
    let idx = 1;
    Object.entries(demoDist).forEach(([choice, pct]) => {
      const n = Math.max(1, Math.round((pct ?? 10) / 5));
      for (let i = 0; i < n; i++) {
        const id = `sim_${idx++}`;
        simulatedVotes[id] = {
          choice,
          reasoning: i === 0 && sampleReasonings[choice] ? sampleReasonings[choice]! : '',
          studentName: `Demo Student ${idx - 1}`,
          ts: Date.now() - idx * 1000,
        };
      }
    });

    if (this.transport === 'firebase' && this.fbMod) {
      const { ref, set } = this.fbMod;
      await set(ref(this.db, `rooms/${this.roomCode}/polls/${caseId}/votes`), simulatedVotes);
    } else {
      const cur = this.readLocalRoom(this.roomCode) || defaultRoomData(this.roomCode);
      cur.polls = cur.polls || {};
      cur.polls[caseId] = { votes: simulatedVotes };
      this.writeLocalRoom(cur);
    }
  }

  async clearAnnotations(targetId: string): Promise<void> {
    if (!this.roomCode) return;
    const nextAnn = { ...(this.roomData?.state?.annotations || {}) };
    delete nextAnn[targetId];
    await this.updateRoomState({ annotations: nextAnn });
  }
}

export const roomSession = new RoomSession();
