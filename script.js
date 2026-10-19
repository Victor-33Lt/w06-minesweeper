const DIFFICULTIES = {
  easy: { size: 9, mines: 10 },
  normal: { size: 12, mines: 40 },
  hard: { size: 16, mines: 99 },
  extreme: { size: 20, mines: 130 }
};

let SIZE = 12;
let MINE_TOTAL = 25;

const boardElement = document.getElementById("board");
const mineCountElement = document.getElementById("mine-count");
const timerElement = document.getElementById("timer");
const messageElement = document.getElementById("message");
const restartButton = document.getElementById("restart");
const difficultyElement = document.getElementById("difficulty");

let cells = [];
let mineCount = 0;
let seconds = 0;
let timer = null;
let started = false;
let gameOver = false;
let firstClick = true;
let openedCount = 0;

// 새 게임 시작
function newGame() {
  clearInterval(timer);
  timer = null;

  const difficulty = difficultyElement
    ? difficultyElement.value
    : "normal";

  const settings = DIFFICULTIES[difficulty] || DIFFICULTIES.normal;

  SIZE = settings.size;
  MINE_TOTAL = settings.mines;

  seconds = 0;
  mineCount = 0;
  started = false;
  gameOver = false;
  firstClick = true;
  openedCount = 0;

  timerElement.textContent = "0";
  mineCountElement.textContent = MINE_TOTAL;
  messageElement.textContent = "안전한 칸을 열어 보세요!";

  cells = Array.from({ length: SIZE * SIZE }, () => ({
    mine: false,
    number: 0,
    opened: false,
    flagged: false,
    exploded: false
  }));

  renderBoard();
}

// 주변 칸의 인덱스 구하기
function getNeighbors(index) {
  const row = Math.floor(index / SIZE);
  const col = index % SIZE;
  const neighbors = [];

  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;

      const r = row + dr;
      const c = col + dc;

      if (r >= 0 && r < SIZE && c >= 0 && c < SIZE) {
        neighbors.push(r * SIZE + c);
      }
    }
  }

  return neighbors;
}

// 첫 클릭한 칸과 주변 8칸을 안전하게 확보하고 지뢰 배치
function placeMines(safeIndex) {
  const safeCells = new Set([
    safeIndex,
    ...getNeighbors(safeIndex)
  ]);

  let candidates = cells
    .map((_, index) => index)
    .filter(index => !safeCells.has(index));

  if (candidates.length < MINE_TOTAL) {
    candidates = cells
      .map((_, index) => index)
      .filter(index => index !== safeIndex);
  }

  // 지뢰 위치 무작위 섞기
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));

    [candidates[i], candidates[j]] =
      [candidates[j], candidates[i]];
  }

  candidates.slice(0, MINE_TOTAL).forEach(index => {
    cells[index].mine = true;
  });

  // 주변 지뢰 개수 계산
  cells.forEach((cell, index) => {
    cell.number = getNeighbors(index)
      .filter(i => cells[i].mine).length;
  });
}

// 타이머 시작
function startTimer() {
  if (started) return;

  started = true;

  timer = setInterval(() => {
    seconds++;
    timerElement.textContent = seconds;
  }, 1000);
}

// 보드 화면 생성
function renderBoard() {
  boardElement.innerHTML = "";

  // 난이도에 맞게 열 개수 변경
  boardElement.style.gridTemplateColumns =
    `repeat(${SIZE}, minmax(0, 1fr))`;

  // 큰 보드에서도 적절한 간격 유지
  boardElement.style.gap = SIZE >= 16 ? "2px" : "3px";

  cells.forEach((cell, index) => {
    const button = document.createElement("button");

    button.type = "button";
    button.className = "cell";

    button.setAttribute(
      "aria-label",
      `행 ${Math.floor(index / SIZE) + 1}, 열 ${index % SIZE + 1}`
    );

    // 열린 칸 표시
    if (cell.opened) {
      button.classList.add("opened");

      if (cell.mine) {
        button.textContent = "💣";

        if (cell.exploded) {
          button.classList.add("exploded");
        }
      } else if (cell.number > 0) {
        button.textContent = cell.number;
        button.classList.add(`n${cell.number}`);
      }
    } else if (cell.flagged) {
      button.textContent = "🚩";
      button.classList.add("flagged");
    }

    // 좌클릭: 칸 열기
    // 좌클릭: 칸 열기 또는 주변 열기(Chord)
    button.addEventListener("click", () => {
      if (cell.opened) {
        // 이미 열린 칸이고 숫자가 있다면 주변 칸 자동 오픈 체크
        if (cell.number > 0) {
          openNeighborsIfFlagsMatch(index);
        }
      } else {
        // 닫힌 칸이면 일반 오픈
        openCell(index);
      }
    });


    // 우클릭: 깃발 표시
    button.addEventListener("contextmenu", event => {
      event.preventDefault();
      toggleFlag(index);
    });

    boardElement.appendChild(button);
  });
}

// 깃발 표시 또는 제거
function toggleFlag(index) {
  if (gameOver) return;

  const cell = cells[index];

  if (cell.opened) return;

  // 깃발 개수 제한
  if (!cell.flagged && mineCount >= MINE_TOTAL) {
    messageElement.textContent =
      `깃발은 최대 ${MINE_TOTAL}개까지 표시할 수 있어요!`;
    return;
  }

  cell.flagged = !cell.flagged;
  mineCount += cell.flagged ? 1 : -1;

  mineCountElement.textContent = MINE_TOTAL - mineCount;
  messageElement.textContent = "지뢰 위치를 추리해 보세요!";

  renderBoard();
}

// 칸 열기
function openCell(index) {
  if (gameOver) return;

  const cell = cells[index];

  if (cell.opened || cell.flagged) return;

  // 첫 클릭 시 지뢰 배치
  if (firstClick) {
    placeMines(index);
    firstClick = false;
  }

  startTimer();

  // 지뢰를 밟은 경우
  if (cell.mine) {
    cell.exploded = true;
    finishGame(false);
    return;
  }

  // 클릭한 칸 하나만 열기
  revealCell(index);

  renderBoard();
  checkWin();
}

// 클릭한 칸 하나만 열기: 자동 확장 없음
function revealCell(index) {
  const cell = cells[index];

  if (cell.opened || cell.flagged || cell.mine) return;

  cell.opened = true;
  openedCount++;
}

// 게임 종료
function finishGame(won) {
  gameOver = true;

  clearInterval(timer);
  timer = null;

  if (won) {
    messageElement.textContent =
      `🎉 승리! ${seconds}초 만에 성공했어요!`;
  } else {
    // 모든 지뢰 공개
    cells.forEach(cell => {
      if (cell.mine) cell.opened = true;
    });

    messageElement.textContent =
      "💥 지뢰를 밟았어요! 새 게임으로 다시 도전하세요.";
  }

  renderBoard();
}

// 승리 판정
function checkWin() {
  if (openedCount === SIZE * SIZE - MINE_TOTAL) {
    finishGame(true);
  }
}

// 새 게임 버튼
restartButton.addEventListener("click", newGame);

// 난이도 변경 시 게임 초기화
if (difficultyElement) {
  difficultyElement.addEventListener("change", newGame);
}

// 최초 실행
newGame();