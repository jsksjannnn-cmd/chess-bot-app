import { analyzeMove, parsePgn } from './chess-analysis.js'

let activeRequestId = null
let cancelled = false

self.addEventListener('message', ({ data }) => {
    if (data.type === 'cancel' && data.requestId === activeRequestId) {
        cancelled = true
        return
    }

    if (data.type === 'analyze') {
        activeRequestId = data.requestId
        cancelled = false
        analyzeGame(data.requestId, data.pgn, data.level)
    }
})

function analyzeGame(requestId, pgn, level) {
    let game

    try {
        game = parsePgn(pgn)
    } catch (error) {
        self.postMessage({
            type: 'error',
            requestId,
            message: error instanceof Error ? error.message : 'Не удалось прочитать PGN.'
        })
        return
    }

    const moves = game.moves
    self.postMessage({
        type: 'loaded',
        requestId,
        headers: game.headers,
        startFen: moves[0].before,
        moves
    })

    let index = 0
    const next = () => {
        if (requestId !== activeRequestId) return
        if (cancelled) {
            self.postMessage({ type: 'cancelled', requestId })
            return
        }

        if (index >= moves.length) {
            self.postMessage({ type: 'complete', requestId })
            return
        }

        try {
            const result = analyzeMove(moves[index], level)
            self.postMessage({ type: 'move-result', requestId, index, result })
            index += 1
            self.postMessage({ type: 'progress', requestId, completed: index, total: moves.length })
            setTimeout(next, 0)
        } catch (error) {
            self.postMessage({
                type: 'error',
                requestId,
                message: error instanceof Error ? error.message : 'Ошибка шахматного движка.'
            })
        }
    }

    setTimeout(next, 0)
}
