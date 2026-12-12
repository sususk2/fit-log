// [패턴] Observer — 구체 Observer들
// 같은 로그인 상태 변경 { user, ready, message } 를 받아 각자 다른 방식으로 반응한다.
// (12주차 강의의 PriceDisplay·PriceAlert·PriceChart처럼, Subject는 update()만 부르고 반응은 각자 정한다)

/** 화면 전환: 로그인 상태를 React 상태로 넘겨 로그인 화면 ↔ 홈 화면을 바꾸게 한다 */
export class ScreenStateObserver {
  constructor(setState) {
    this.setState = setState;
  }

  update(state) {
    this.setState(state);
  }
}

/** 브라우저 탭 제목: 로그인한 사용자를 탭 제목에 표시한다 */
export class TitleObserver {
  constructor(doc = globalThis.document) {
    this.doc = doc;
  }

  update({ user, ready }) {
    if (!this.doc || !ready) return; // 확인 중에는 기존 제목 유지
    const name = user ? (user.displayName || user.email.split('@')[0]) : '';
    this.doc.title = user ? `FitLog · ${name}님` : 'FitLog · 로그인';
  }
}
