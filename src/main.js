import { Chess } from 'chess.js'

const examplePgn = `1. e4 e5 2. Nf3 Nc6
3. Bc4 Bc5 4. c3 Nf6
5. d4 exd4 6. cxd4 Bb4+ *`
const MAX_FILE_BYTES = 1024 * 1024
const pieces = {
    w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
    b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
}

const form = document.querySelector('#pgn-form')
const pgnInput = document.querySelector('#pgn-input')
const analyzeButton = document.querySelector('#analyze-button')
const cancelButton = document.querySelector('#cancel-analysis')
const exampleButton = document.querySelector('#load-example')
const pgnFile = document.querySelector('#pgn-file')
const engineLevel = document.querySelector('#engine-level')
const errorMessage = document.querySelector('#error-message')
const analysisPanel = document.querySelector('#analysis-panel')
const gameMeta = document.querySelector('#game-meta')
const board = document.querySelector('#board')
const turnIndicator = document.querySelector('#turn-indicator')
const positionLabel = document.querySelector('#position-label')
const positionEval = document.querySelector('#position-eval')
const boardNote = document.querySelector('#board-note')
const moveCounter = document.querySelector('#move-counter')
const moveList = document.querySelector('#move-list')
const analysisProgress = document.querySelector('#analysis-progress')
const analysisBar = document.querySelector('#analysis-bar')
const engineLabel = document.querySelector('#engine-label')
const summaryAnalyzed = document.querySelector('#summary-analyzed')
const summaryGood = document.querySelector('#summary-good')
const summaryInaccuracies = document.querySelector('#summary-inaccuracies')
const summaryMistakes = document.querySelector('#summary-mistakes')
const previousButton = document.querySelector('#previous-move')
const nextButton = document.querySelector('#next-move')
const firstButton = document.querySelector('#first-move')
const lastButton = document.querySelector('#last-move')

const worker = new Worker('./analysis-worker.js')
let requestId = 0
let moves = []
let moveResults = []
let currentPly = 0
let startFen = new Chess().fen()

pgnInput.value = examplePgn

if (window.Telegram?.WebApp) {
    window.Telegram.WebApp.ready()
    window.Telegram.WebApp.expand()
}

exampleButton.addEventListener('click', () => {
    pgnInput.value = examplePgn
    pgnInput.focus()
})

pgnFile.addEventListener('change', async () => {
    const file = pgnFile.files?.[0]
    if (!file) return

    pgnFile.value = ''
    if (file.size > MAX_FILE_BYTES) {
        showError('PGN-файл слишком большой. Максимальный размер — 1 МБ.')
        return
    }

    try {
        pgnInput.value = await file.text()
        errorMessage.hidden = true
        pgnInput.focus()
    } catch {
        showError('Не удалось прочитать файл. Попробуйте выбрать его ещё раз.')
    }
})

form.addEventListener('submit', (event) => {
    event.preventDefault()
    errorMessage.hidden = true
    errorMessage.textContent = ''
    analyzeButton.disabled = true
    analyzeButton.querySelector('span:last-child').textContent = 'Загрузка партии…'
    cancelButton.hidden = false
    cancelButton.disabled = false

    if (requestId) worker.postMessage({ type: 'cancel', requestId })
    requestId += 1
    worker.postMessage({
        type: 'analyze',
        requestId,
        pgn: pgnInput.value,
        level: Number(engineLevel.value)
    })
})

cancelButton.addEventListener('click', () => {
    cancelButton.disabled = true
    analysisProgress.textContent = 'Останавливаю…'
    worker.postMessage({ type: 'cancel', requestId })
})

worker.addEventListener('message', ({ data }) => {
    if (data.requestId !== requestId) return

    if (data.type === 'error') {
        showError(data.message)
        finishAnalysis()
        return
    }

    if (data.type === 'loaded') {
        moves = data.moves
        moveResults = Array(moves.length).fill(null)
        currentPly = 0
        startFen = data.startFen
        analysisPanel.hidden = false
        gameMeta.textContent = [data.headers.White, data.headers.Black].filter(Boolean).join(' — ')
        engineLabel.textContent = `ЛОКАЛЬНЫЙ ДВИЖОК · ${engineLevel.selectedOptions[0].text.toUpperCase()}`
        renderMoveRows()
        updateSummary()
        renderPosition()
        analysisProgress.textContent = `0 / ${moves.length}`
        analysisBar.max = moves.length
        analysisBar.value = 0
        analysisPanel.scrollIntoView({ behavior: 'smooth', block: 'start' })
        return
    }

    if (data.type === 'move-result') {
        moveResults[data.index] = data.result
        updateMoveRow(data.index)
        updateSummary()
        if (currentPly === data.index + 1) renderPosition()
        return
    }

    if (data.type === 'progress') {
        analysisProgress.textContent = `${data.completed} / ${data.total}`
        analysisBar.value = data.completed
        return
    }

    if (data.type === 'complete' || data.type === 'cancelled') {
        if (data.type === 'complete') {
            analysisProgress.textContent = 'Готово'
            analysisBar.value = analysisBar.max
        } else {
            analysisProgress.textContent = `Остановлено · ${moveResults.filter(Boolean).length} / ${moves.length}`
        }
        finishAnalysis()
    }
})

worker.addEventListener('error', () => {
    showError('Не удалось запустить локальный шахматный движок.')
    finishAnalysis()
})

previousButton.addEventListener('click', () => setPly(currentPly - 1))
nextButton.addEventListener('click', () => setPly(currentPly + 1))
firstButton.addEventListener('click', () => setPly(0))
lastButton.addEventListener('click', () => setPly(moves.length))

document.addEventListener('keydown', (event) => {
    if (analysisPanel.hidden || event.altKey || event.ctrlKey || event.metaKey) return
    if (event.target instanceof HTMLElement && event.target.matches('input, textarea, select, [contenteditable="true"]')) return

    if (event.key === 'ArrowLeft') {
        event.preventDefault()
        setPly(currentPly - 1)
    } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        setPly(currentPly + 1)
    } else if (event.key === 'Home') {
        event.preventDefault()
        setPly(0)
    } else if (event.key === 'End') {
        event.preventDefault()
        setPly(moves.length)
    }
})

function setPly(ply) {
    currentPly = Math.max(0, Math.min(moves.length, ply))
    renderPosition()
}

function showError(message) {
    errorMessage.textContent = message
    errorMessage.hidden = false
}

function finishAnalysis() {
    analyzeButton.disabled = false
    analyzeButton.querySelector('span:last-child').textContent = 'Разобрать партию'
    cancelButton.hidden = true
    cancelButton.disabled = false
}

function updateSummary() {
    const results = moveResults.filter(Boolean)
    summaryAnalyzed.textContent = `${results.length} / ${moves.length}`
    summaryGood.textContent = String(results.filter(({ verdict }) =>
        verdict === 'Лучший ход' || verdict === 'Хорошо'
    ).length)
    summaryInaccuracies.textContent = String(results.filter(({ verdict }) =>
        verdict === 'Неточность'
    ).length)
    summaryMistakes.textContent = String(results.filter(({ verdict }) =>
        verdict === 'Ошибка' || verdict === 'Грубая ошибка'
    ).length)
}

function renderMoveRows() {
    moveList.replaceChildren()

    moves.forEach((move, index) => {
        const row = document.createElement('button')
        row.type = 'button'
        row.className = 'move-row'
        row.dataset.ply = String(index + 1)
        row.addEventListener('click', () => setPly(index + 1))

        const number = document.createElement('span')
        number.className = 'move-number'
        number.textContent = `${Math.floor(index / 2) + 1}${move.color === 'w' ? '.' : '…'}`

        const san = document.createElement('span')
        san.className = 'move-san'
        san.textContent = move.san

        const verdict = document.createElement('span')
        verdict.className = 'move-verdict'
        verdict.textContent = 'Анализ…'

        const details = document.createElement('span')
        details.className = 'move-details'
        details.textContent = 'Лучший ход: вычисляется'

        row.append(number, san, verdict, details)
        moveList.append(row)
    })
}

function updateMoveRow(index) {
    const row = moveList.querySelector(`[data-ply="${index + 1}"]`)
    const result = moveResults[index]
    if (!row || !result) return

    const verdict = row.querySelector('.move-verdict')
    verdict.textContent = result.loss === null ? result.verdict : `${result.verdict} · −${formatScore(result.loss)}`
    verdict.className = `move-verdict ${result.grade}`
    row.querySelector('.move-details').textContent = result.bestSan
        ? `Лучший ход: ${result.bestSan}`
        : 'Лучший ход: нет данных'
}

function renderPosition() {
    const fen = currentPly === 0 ? startFen : moves[currentPly - 1].after
    const chess = new Chess(fen)
    const squares = chess.board()
    const previousMove = currentPly > 0 ? moves[currentPly - 1] : null
    const ranks = ['8', '7', '6', '5', '4', '3', '2', '1']
    const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']

    board.replaceChildren()
    squares.forEach((rank, rowIndex) => {
        rank.forEach((piece, columnIndex) => {
            const squareName = `${files[columnIndex]}${ranks[rowIndex]}`
            const square = document.createElement('div')
            square.className = `square ${(rowIndex + columnIndex) % 2 === 0 ? 'light' : 'dark'}`
            square.setAttribute('role', 'gridcell')
            square.setAttribute('aria-label', piece
                ? `${squareName}, ${piece.color === 'w' ? 'белые' : 'чёрные'}: ${piece.type}`
                : squareName)

            if (previousMove && (squareName === previousMove.from || squareName === previousMove.to)) {
                square.classList.add('last-move')
            }

            if (piece) {
                const glyph = document.createElement('span')
                glyph.className = piece.color === 'w' ? 'piece-white' : 'piece-black'
                glyph.textContent = pieces[piece.color][piece.type]
                square.append(glyph)
            }

            if (columnIndex === 0 || rowIndex === 7) {
                const coordinate = document.createElement('span')
                coordinate.className = 'square-coordinate'
                coordinate.textContent = columnIndex === 0 && rowIndex === 7
                    ? `${ranks[rowIndex]} ${files[columnIndex]}`
                    : columnIndex === 0 ? ranks[rowIndex] : files[columnIndex]
                square.append(coordinate)
            }

            board.append(square)
        })
    })

    const turn = fen.split(' ')[1] === 'w' ? 'белых' : 'чёрных'
    turnIndicator.style.background = turn === 'белых' ? 'var(--accent)' : '#9da9a0'
    positionLabel.textContent = currentPly === 0
        ? 'Начальная позиция'
        : `Ход ${Math.ceil(currentPly / 2)} · ${moves[currentPly - 1].san}`
    moveCounter.textContent = `${currentPly} / ${moves.length}`
    boardNote.textContent = chess.isCheck() ? `Шах королю ${turn}` : `Ход ${turn}`

    const latestResult = currentPly > 0 ? moveResults[currentPly - 1] : null
    positionEval.textContent = latestResult?.evalScore == null
        ? '—'
        : formatEvaluation(latestResult.evalScore)
    positionEval.title = 'Оценка позиции после хода; плюс означает перевес белых'

    previousButton.disabled = currentPly === 0
    firstButton.disabled = currentPly === 0
    nextButton.disabled = currentPly === moves.length
    lastButton.disabled = currentPly === moves.length

    moveList.querySelectorAll('.move-row').forEach((row) => {
        row.classList.toggle('selected', Number(row.dataset.ply) === currentPly)
    })
}

function formatScore(centipawns) {
    return centipawns >= 100 ? `${(centipawns / 100).toFixed(1)} п.` : `${centipawns} цп`
}

function formatEvaluation(centipawns) {
    const pawns = centipawns / 100
    return `${pawns > 0 ? '+' : ''}${pawns.toFixed(2)}`
}
