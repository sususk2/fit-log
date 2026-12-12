// [패턴] Command — "삭제"를 객체로 만들어 실행(execute)과 되돌리기(undo)를 함께 담는다.
// 변경 전: 확인창 뒤에 deleteDoc을 바로 호출 → 지운 뒤에는 되돌릴 방법이 없었다.
// 변경 후: 07-14 강의의 구조를 따른다.
//   Command(약속)       : execute() / undo()
//   ConcreteCommand     : DeleteRecordCommand — 지우기 전 기록을 보관
//   Receiver            : 저장소(Repository) — remove / restore를 실제로 수행
//   Invoker             : CommandHistory — 명령을 실행하고 스택에 쌓아 되돌리기를 요청
//   Client              : HomePage — 어떤 명령을 만들어 Invoker에 넘길지 정한다

/** Command 약속: 모든 명령은 execute()와 undo()를 구현한다 */
export class Command {
  constructor({ undoable = true } = {}) {
    this.undoable = undoable;
  }

  async execute() {
    throw new Error('execute()를 구현해야 합니다.');
  }

  async undo() {
    throw new Error('undo()를 구현해야 합니다.');
  }
}

export class DeleteRecordCommand extends Command {
  /**
   * @param repository remove(id) / restore(item) 를 가진 저장소
   * @param item 지울 기록 (id 포함)
   * @param label 화면 안내용 이름 (예: "점심 · 김밥 1줄")
   * @param undoable 되돌리기 허용 여부 (예: 보관한 계획은 서버 규칙상 되살릴 수 없음)
   */
  constructor(repository, item, label, { undoable = true } = {}) {
    super({ undoable });
    this.repository = repository; // Receiver
    this.item = { ...item };
    this.label = label;
  }

  async execute() {
    await this.repository.remove(this.item.id);
  }

  async undo() {
    if (!this.undoable) throw new Error('이 기록은 되돌릴 수 없습니다.');
    await this.repository.restore(this.item);
  }
}

export class CommandHistory {
  constructor({ limit = 10 } = {}) {
    this.limit = limit;
    this.stack = [];
  }

  async run(command) {
    if (!(command instanceof Command)) throw new TypeError('Command만 실행할 수 있습니다.');
    await command.execute();
    if (command.undoable) {
      this.stack.push(command);
      if (this.stack.length > this.limit) this.stack.shift();
    }
    return command;
  }

  peek() {
    return this.stack[this.stack.length - 1] ?? null;
  }

  canUndo() {
    return this.stack.length > 0;
  }

  /** 마지막 명령을 되돌린다. 실패하면 다시 시도할 수 있도록 기록에 남겨 둔다. */
  async undo() {
    const command = this.stack.pop();
    if (!command) return null;
    try {
      await command.undo();
      return command;
    } catch (error) {
      this.stack.push(command);
      throw error;
    }
  }

  clear() {
    this.stack = [];
  }
}
