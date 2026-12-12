// [패턴] Observer — 로그인 상태 저장소 (Subject를 가진 쪽)
// Firebase onAuthStateChanged를 한 번만 구독하고, 등록된 Observer들에게 { user, ready, message }를 update()로 알린다.
// observe 함수를 밖에서 받기 때문에 테스트에서는 가짜 observe로 바꿔 끼울 수 있다.
import { Subject } from '../lib/Subject.js';
import { FirebaseUserAdapter } from './adapters.js';
import { errorMessage } from '../errors.js';

export function createAuthStore({ auth, observe, adapt = (user) => new FirebaseUserAdapter(user).toAppUser() }) {
  const subject = new Subject();
  let state = { user: null, ready: false, message: '' };
  let stop = null;

  function setState(next) {
    state = next;
    subject.notify(state);
  }

  function start() {
    if (stop) return;
    stop = observe(auth,
      (firebaseUser) => setState({ user: adapt(firebaseUser), ready: true, message: '' }),
      (error) => setState({ user: null, ready: true, message: errorMessage(error) }));
  }

  return {
    getState: () => state,
    /** Observer 등록. 등록하자마자 현재 상태를 한 번 알려 주고, 해제 함수를 돌려준다 */
    register(observer) {
      const unregister = subject.register(observer);
      start();
      observer.update(state);
      return () => {
        unregister();
        // 마지막 Observer가 떠나면 Firebase 관찰도 끝낸다 (구독 생명주기)
        if (subject.size === 0 && stop) {
          stop();
          stop = null;
        }
      };
    },
  };
}
