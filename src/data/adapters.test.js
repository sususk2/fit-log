import { describe, it, expect } from 'vitest';
import {
  fromSnapshot, toAppUser, toMillis, toStoredFields,
  RecordSource, UserSource, SnapshotRecordAdapter, FirebaseUserAdapter,
} from './adapters.js';
import { createAuthStore } from './authStore.js';
import { Subject } from '../lib/Subject.js';
import { ScreenStateObserver, TitleObserver } from './authObservers.js';

describe('Adapter: Firebase 값 변환', () => {
  it('Timestamp · Date · 숫자 · 없음 을 밀리초로 바꾼다', () => {
    expect(toMillis({ toMillis: () => 1234 })).toBe(1234);
    expect(toMillis({ seconds: 2, nanoseconds: 5e8 })).toBe(2500);
    expect(toMillis(new Date(99))).toBe(99);
    expect(toMillis(7)).toBe(7);
    expect(toMillis(null)).toBeNull(); // serverTimestamp가 아직 안 채워진 경우
  });
  it('Firebase User를 앱 사용자 객체로 바꾼다', () => {
    expect(toAppUser({ uid: 'u1', email: 'a@b.com', displayName: null, providerData: [] }))
      .toEqual({ uid: 'u1', email: 'a@b.com', displayName: '' });
    expect(toAppUser(null)).toBeNull();
  });
  it('문서 스냅샷을 id·createdAtMs가 붙은 객체로 바꾸고, 저장할 때는 다시 뺀다', () => {
    const snap = { id: 'w1', data: () => ({ name: '걷기', createdAt: { toMillis: () => 10 } }) };
    const item = fromSnapshot(snap);
    expect(item).toMatchObject({ id: 'w1', name: '걷기', createdAtMs: 10 });
    expect(toStoredFields(item)).toEqual({ name: '걷기' });
  });
});

describe('Adapter: Target · Adaptee · Adapter 구조', () => {
  it('SnapshotRecordAdapter는 Firestore 문서(Adaptee)를 안에 들고 Target(toRecord)으로 바꾼다', () => {
    const snapshot = { id: 'm1', data: () => ({ food: '김밥', createdAt: null }) };
    const adapter = new SnapshotRecordAdapter(snapshot);
    expect(adapter instanceof RecordSource).toBe(true);
    expect(adapter.snapshot).toBe(snapshot);
    expect(adapter.toRecord()).toEqual({ food: '김밥', createdAt: null, id: 'm1', createdAtMs: null });
    expect(() => new RecordSource().toRecord()).toThrow();
  });

  it('FirebaseUserAdapter는 Firebase User(Adaptee)를 Target(toAppUser)으로 바꾼다', () => {
    const adapter = new FirebaseUserAdapter({ uid: 'u9', email: null, displayName: '민준', providerData: [] });
    expect(adapter instanceof UserSource).toBe(true);
    expect(adapter.toAppUser()).toEqual({ uid: 'u9', email: '', displayName: '민준' });
    expect(new FirebaseUserAdapter(null).toAppUser()).toBe(null);
  });
});

describe('Observer: Subject와 로그인 상태 저장소', () => {
  it('등록된 Observer 모두에게 update로 알리고, 해제하면 더 알리지 않는다', () => {
    const subject = new Subject();
    const got = [];
    const a = { update: (v) => got.push(`A${v}`) };
    const b = { update: (v) => got.push(`B${v}`) };
    const stopA = subject.register(a);
    subject.register(b);
    subject.notify(1);
    stopA();
    subject.notify(2);
    expect(subject.unregister(b)).toBe(true);
    subject.notify(3);
    expect(got).toEqual(['A1', 'B1', 'B2']);
  });

  it('update가 없는 객체는 Observer로 등록할 수 없다', () => {
    const subject = new Subject();
    expect(() => subject.register({})).toThrow(TypeError);
    expect(() => subject.register((v) => v)).toThrow(TypeError);
    expect(subject.size).toBe(0);
  });

  it('한 Observer가 오류를 내도 나머지 Observer는 알림을 받는다', () => {
    const errors = [];
    const subject = new Subject((e) => errors.push(e.message));
    const got = [];
    subject.register({ update: () => { throw new Error('고장'); } });
    subject.register({ update: (v) => got.push(v) });
    subject.notify('로그인');
    expect(got).toEqual(['로그인']);
    expect(errors).toEqual(['고장']);
  });

  it('Firebase 관찰은 한 번만 시작하고, 마지막 Observer가 떠나면 끝낸다', () => {
    let started = 0;
    let stopped = 0;
    let emit;
    const observe = (_auth, next) => { started += 1; emit = next; return () => { stopped += 1; }; };
    const store = createAuthStore({ auth: {}, observe });

    const a = [];
    const b = [];
    const stopA = store.register({ update: (s) => a.push(s) });
    const stopB = store.register({ update: (s) => b.push(s) });
    expect(started).toBe(1);
    expect(a[0]).toEqual({ user: null, ready: false, message: '' });

    emit({ uid: 'u1', email: 'a@b.com', displayName: '민준' });
    expect(a.at(-1).user).toEqual({ uid: 'u1', email: 'a@b.com', displayName: '민준' });
    expect(b.at(-1).ready).toBe(true);

    stopA();
    expect(stopped).toBe(0);
    stopB();
    expect(stopped).toBe(1);
  });

  it('같은 로그인 변경에 화면 Observer와 탭 제목 Observer가 각자 다르게 반응한다', () => {
    let emit;
    const store = createAuthStore({ auth: {}, observe: (_a, next) => { emit = next; return () => {}; } });
    const screens = [];
    const doc = { title: 'FitLog · 운동·식단 기록' };
    store.register(new ScreenStateObserver((s) => screens.push(s)));
    store.register(new TitleObserver(doc));
    expect(doc.title).toBe('FitLog · 운동·식단 기록'); // 확인 중에는 제목 유지

    emit({ uid: 'u1', email: 'test-a@test.com', displayName: '' });
    expect(screens.at(-1).user.uid).toBe('u1');
    expect(doc.title).toBe('FitLog · test-a님');

    emit(null);
    expect(screens.at(-1).user).toBe(null);
    expect(doc.title).toBe('FitLog · 로그인');
  });

  it('관찰 오류는 한국어 안내로 바꿔 알린다', () => {
    let fail;
    const store = createAuthStore({ auth: {}, observe: (_a, _n, onError) => { fail = onError; return () => {}; } });
    let state;
    store.register({ update: (s) => { state = s; } });
    fail({ code: 'auth/network-request-failed' });
    expect(state).toEqual({ user: null, ready: true, message: '인터넷 연결을 확인해 주세요.' });
  });
});
