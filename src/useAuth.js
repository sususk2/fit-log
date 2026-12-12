import { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, setupError } from './firebase.js';
import { createAuthStore } from './data/authStore.js';
import { ScreenStateObserver, TitleObserver } from './data/authObservers.js';

// 로그인 상태를 Firebase에서 받아 온다. (7주차 실습 useAuth를 Observer 방식으로 바꿈)
// 로그인 상태 하나가 바뀌면 두 Observer가 각자 반응한다: 화면 전환, 브라우저 탭 제목.
const authStore = setupError ? null : createAuthStore({ auth, observe: onAuthStateChanged });

export function useAuth() {
  const [state, setState] = useState(() => authStore?.getState() ?? { user: null, ready: false, message: '' });

  useEffect(() => {
    if (!authStore) return undefined;
    const stopScreen = authStore.register(new ScreenStateObserver(setState));
    const stopTitle = authStore.register(new TitleObserver());
    // 화면이 사라지면 두 Observer 모두 해제 (마지막 해제 때 Firebase 관찰도 끝남)
    return () => {
      stopScreen();
      stopTitle();
    };
  }, []);

  return state;
}
