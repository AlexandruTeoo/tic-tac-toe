// ========== Player Factory ==========
const Player = (name, mark) => {
    const getName = () => name;
    const getMark = () => mark;
    const setName = (newName) => { name = newName; };
    return { getName, getMark, setName };
};

// ========== Gameboard (single instance via IIFE) ==========
const Gameboard = (() => {
    const _board = Array(9).fill("");

    const getBoard = () => _board.slice(); // defensive copy
    const reset = () => { for (let i = 0; i < 9; i++) _board[i] = ""; };

    const placeMark = (index, mark) => {
        if (index < 0 || index > 8) return { ok: false, reason: "index_invalid" };
        if (_board[index] !== "") return { ok: false, reason: "spot_taken" };
        _board[index] = mark;
        return { ok: true };
    };

    const isFull = () => _board.every(c => c !== "");
    const getCell = (index) => _board[index];

    return { getBoard, reset, placeMark, isFull, getCell };
})();

// ========== Game Controller (single instance via IIFE) ==========
const Game = (() => {
    const _players = [Player("Jucător X", "X"), Player("Jucător O", "O")];
    let _current = 0;
    let _isOver = true;
    let _winner = null;
    let _winningLine = null;

    const WIN_LINES = [
        [0,1,2],[3,4,5],[6,7,8],
        [0,3,6],[1,4,7],[2,5,8],
        [0,4,8],[2,4,6]
    ];

    const getPlayers = () => _players;
    const getCurrentPlayer = () => _players[_current];
    const isOver = () => _isOver;
    const getWinner = () => _winner;
    const getWinningLine = () => (_winningLine ? _winningLine.slice() : null);

    const setPlayerNames = (nameX, nameO) => {
        _players[0].setName(nameX || "Jucător X");
        _players[1].setName(nameO || "Jucător O");
    };

    const start = () => {
        Gameboard.reset();
        _current = 0;
        _isOver = false;
        _winner = null;
        _winningLine = null;
    };

    const _checkWinnerMark = () => {
        const b = Gameboard.getBoard();
        for (const line of WIN_LINES) {
            const [a, c, d] = line;
            if (b[a] && b[a] === b[c] && b[a] === b[d]) {
                return {mark: b[a], line};
            }
        }
        return null;
    };

    const _finishIfEnded = () => {
        const winningMark = _checkWinnerMark();
        const win = _checkWinnerMark();
        if (win) {
            _isOver = true;
            _winningLine = win.line.slice();
            _winner = _players.find(p => p.getMark() === win.mark) || null;
            return { ended: true, result: "win", winner: _winner, line: _winningLine.slice() };
        }
        if (Gameboard.isFull()) {
            _isOver = true;
            _winner = null;
            _winningLine = null;
            return { ended: true, result: "tie", winner: null, line: null };
        }
        return { ended: false, line: null };
    };

    const playTurn = (index) => {
        if (_isOver) return { ok: false, reason: "game_over" };

        const player = getCurrentPlayer();
        const placed = Gameboard.placeMark(index, player.getMark());
        if (!placed.ok) return placed;

        const ended = _finishIfEnded();
        if (!ended.ended) _current = (_current + 1) % 2;

        return { ok: true, ...ended };
    };

    // Console helper: "console first"
    const debugPrint = () => {
        const b = Gameboard.getBoard();
        console.log(
            b.slice(0,3).map(x => x || "·").join(" "),
            "\n",
            b.slice(3,6).map(x => x || "·").join(" "),
            "\n",
            b.slice(6,9).map(x => x || "·").join(" ")
        );
    };

    return {
        getWinningLine, getPlayers, getCurrentPlayer, isOver, getWinner,
        setPlayerNames, start, playTurn, debugPrint
    };
})();

// ========== Display / DOM Controller (single instance via IIFE) ==========
const DisplayController = (() => {
    const boardEl = document.getElementById("board");
    const statusEl = document.getElementById("status");
    const turnPillEl = document.getElementById("turnPill");
    const p1El = document.getElementById("p1");
    const p2El = document.getElementById("p2");
    const startBtn = document.getElementById("startBtn");

    const _cells = [];

    const _buildBoard = () => {
        boardEl.innerHTML = "";
        _cells.length = 0;

        for (let i = 0; i < 9; i++) {
            const cell = document.createElement("div");
            cell.className = "cell";
            cell.dataset.index = String(i);
            cell.setAttribute("role", "button");
            cell.setAttribute("tabindex", "0");
            cell.setAttribute("aria-label", `Celula ${i + 1}`);
            boardEl.appendChild(cell);
            _cells.push(cell);
        }
    };

    const _setStatus = (text) => { statusEl.textContent = text; };
    const _setTurnPill = (text) => { turnPillEl.textContent = text; };

    const render = () => {
        const board = Gameboard.getBoard();
        for (let i = 0; i < 9; i++) {
            _cells[i].textContent = board[i];
            _cells[i].classList.toggle("taken", board[i] !== "");
            _cells[i].classList.remove("win");
        }

        if (Game.isOver()) {
            const w = Game.getWinner();
            if (w) {
                _setStatus(`${w.getName()} a câștigat (${w.getMark()})!`);
                _setTurnPill("Tur: —");

                const line = Game.getWinningLine();
                if (line) line.forEach(i => _cells[i].classList.add("win"));
            }
            else {
                _setStatus("Egal!");
                _setTurnPill("Tur: —");
            }
        } else {
            const cp = Game.getCurrentPlayer();
            _setStatus(`Joc în desfășurare. Mută: ${cp.getName()} (${cp.getMark()})`);
            _setTurnPill(`Tur: ${cp.getMark()}`);
        }
    };

    const _handleCellActivate = (index) => {
        const res = Game.playTurn(index);

        if (!res.ok) {
            if (res.reason === "spot_taken") _setStatus("Celula e ocupată. Alege alta.");
            if (res.reason === "game_over") _setStatus("Jocul s-a terminat. Apasă Start / Restart.");
            return;
        }

        render();
    };

    const _wireEvents = () => {
        boardEl.addEventListener("click", (e) => {
            const cell = e.target.closest(".cell");
            if (!cell) return;
            _handleCellActivate(Number(cell.dataset.index));
        });

        boardEl.addEventListener("keydown", (e) => {
            if (e.key !== "Enter" && e.key !== " ") return;
            const cell = e.target.closest(".cell");
            if (!cell) return;
            e.preventDefault();
            _handleCellActivate(Number(cell.dataset.index));
        });

        startBtn.addEventListener("click", () => {
            Game.setPlayerNames(p1El.value.trim(), p2El.value.trim());
            Game.start();
            render();
        });
    };

    const init = () => {
        _buildBoard();
        _wireEvents();
        render();
    };

    return { init, render };
})();

// Minimal global code
DisplayController.init();