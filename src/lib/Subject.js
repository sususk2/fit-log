// [패턴] Observer — Subject(변경을 아는 쪽)
// 12주차 강의의 Stock처럼 Observer 목록을 관리하고, 상태가 바뀌면 update()로 알린다.
//   Observer 약속:  { update(value) }   (구체 Observer는 src/data/authObservers.js)
//   register(observer)   → 구독 등록, 해제 함수를 돌려준다
//   unregister(observer) → 등록할 때 쓴 같은 객체를 목록에서 뺀다
//   notify(value)        → 지금 등록된 Observer 모두에게 update(value)
// 로그인 상태(authStore)와 메모리 저장소(memoryRepository)가 이 Subject로 변경을 알린다.
export class Subject {
  #observers = new Set();

  /** @param onError 한 Observer의 오류를 받는 함수 (다른 Observer 알림은 계속한다) */
  constructor(onError = (error) => console.error(error)) {
    this.onError = onError;
  }

  /** @returns 구독 해제 함수 */
  register(observer) {
    if (!observer || typeof observer.update !== 'function') {
      throw new TypeError('Observer는 update(value) 메서드가 필요합니다.');
    }
    this.#observers.add(observer);
    return () => this.unregister(observer);
  }

  unregister(observer) {
    return this.#observers.delete(observer);
  }

  notify(value) {
    // 알리는 도중 등록·해제가 일어나도 이번 알림 대상이 바뀌지 않도록 복사본으로 돈다
    for (const observer of [...this.#observers]) {
      try {
        observer.update(value);
      } catch (error) {
        // 한 Observer가 실패해도 나머지 Observer는 알림을 받는다
        try { this.onError(error); } catch { /* 오류 처리 함수의 오류도 격리 */ }
      }
    }
  }

  get size() {
    return this.#observers.size;
  }
}
