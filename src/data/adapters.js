// [패턴] Adapter — Firebase가 주는 모양(Adaptee)을 앱이 기대하는 모양(Target)으로 바꾼다.
// 07-06 강의의 PaymentAdapter처럼, Adapter 클래스가 Adaptee 객체를 안에 들고 Target 메서드를 제공한다.
//
//   Target  (앱이 기대하는 인터페이스)   Adaptee (Firebase가 주는 객체)        Adapter
//   RecordSource.toRecord()         ←   Firestore DocumentSnapshot       ←   SnapshotRecordAdapter
//   UserSource.toAppUser()          ←   Firebase Auth User               ←   FirebaseUserAdapter
//
// Client(FirestoreRecordRepository, authStore)는 Target 메서드만 부르고 Firebase 타입의 세부 구조는 모른다.

/** Firestore Timestamp · Date · 숫자 → 밀리초 숫자 (없으면 null). Adapter 안에서 쓰는 변환 도구 */
export function toMillis(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') return value;
  if (value instanceof Date) return value.getTime();
  if (typeof value.toMillis === 'function') return value.toMillis();
  if (typeof value.seconds === 'number') return value.seconds * 1000 + Math.floor((value.nanoseconds ?? 0) / 1e6);
  return null;
}

// ── Target: 앱이 기대하는 인터페이스 ──
/** 기록 하나를 { ...필드, id, createdAtMs } 모양으로 돌려준다 */
export class RecordSource {
  toRecord() {
    throw new Error('toRecord()를 구현해야 합니다.');
  }
}

/** 로그인 사용자를 { uid, email, displayName } 모양으로 돌려준다 */
export class UserSource {
  toAppUser() {
    throw new Error('toAppUser()를 구현해야 합니다.');
  }
}

// ── Adapter: Target을 구현하고, 안에 든 Adaptee를 변환한다 ──
export class SnapshotRecordAdapter extends RecordSource {
  /** @param snapshot Adaptee — Firestore DocumentSnapshot ({ id, data() }) */
  constructor(snapshot) {
    super();
    this.snapshot = snapshot;
  }

  toRecord() {
    const data = this.snapshot.data();
    // serverTimestamp가 아직 채워지지 않은 새 기록은 createdAtMs가 null → 정렬할 때 맨 뒤로 간다
    return { ...data, id: this.snapshot.id, createdAtMs: toMillis(data.createdAt) };
  }
}

export class FirebaseUserAdapter extends UserSource {
  /** @param firebaseUser Adaptee — Firebase Auth User (없으면 null) */
  constructor(firebaseUser) {
    super();
    this.firebaseUser = firebaseUser;
  }

  toAppUser() {
    const user = this.firebaseUser;
    if (!user) return null;
    return { uid: user.uid, email: user.email ?? '', displayName: user.displayName ?? '' };
  }
}

// ── 짧게 쓰기 위한 함수 (안에서 Adapter를 만든다) ──
export const fromSnapshot = (snapshot) => new SnapshotRecordAdapter(snapshot).toRecord();
export const toAppUser = (firebaseUser) => new FirebaseUserAdapter(firebaseUser).toAppUser();

/** 반대 방향: 앱 객체 → 저장할 필드만 (id·createdAt·createdAtMs 제거) */
export function toStoredFields(item) {
  // eslint-disable-next-line no-unused-vars
  const { id, createdAt, createdAtMs, ...fields } = item;
  return fields;
}
