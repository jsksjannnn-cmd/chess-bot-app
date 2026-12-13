import { Chess } from 'chess.js'
import { gradeMoveLoss } from './chess-analysis.js'

export function parseUciInfo(line) {
    if (!line.startsWith('info ')) return null

    const depth = Number(line.match(/\bdepth (\d+)/)?.[1])
    const multipv = Number(line.match(/\bmultipv (\d+)/)?.[1] ?? 1)
    const scoreMatch = line.match(/\bscore (cp|mate) (-?\d+)/)
    if (!Number.isFinite(depth) || !scoreMatch) return null

    const type = scoreMatch[1]
    const rawScore = Number(scoreMatch[2])
    const move = line.match(/\bpv\s+([a-h][1-8][a-h][1-8][qrbn]?)/)?.[1] ?? null
    const score = type === 'mate'
        ? Math.sign(rawScore) * (30000 - Math.min(10000, Math.abs(rawScore) * 100))
        : rawScore

    return {
        depth,
        multipv: Number.isFinite(multipv) ? multipv : 1,
        score,
        mate: type === 'mate' ? rawScore : null,
        move
    }
}

function toWhiteScore(score, fen) {
    const sign = fen.split(' ')[1] === 'w' ? 1 : -1
    return {
        evalScore: score.score * sign,
        evalMate: score.mate === null ? null : score.mate * sign
    }
}

function moveSan(fen, uciMove) {
    if (!uciMove || uciMove === '(none)') return null
    const chess = new Chess(fen)
    const move = chess.move({
        from: uciMove.slice(0, 2),
        to: uciMove.slice(2, 4),
        ...(uciMove[4] ? { promotion: uciMove[4] } : {})
    })
    return move?.san ?? null
}

export class StockfishClient {
    constructor() {
        this.worker = new Worker('./assets/stockfish/stockfish-19-lite-single.js')
        this.search = null
        this.readyPromise = new Promise((resolve, reject) => {
            this.resolveReady = resolve
            this.rejectReady = reject
        })

        this.worker.addEventListener('message', ({ data }) => this.handleMessage(String(data)))
        this.worker.addEventListener('error', (event) => {
            const error = new Error(event.message || 'Ошибка запуска Stockfish 19.')
            this.rejectReady?.(error)
            if (this.search) {
                const search = this.search
                this.search = null
                search.reject(error)
                search.cancelWaiters.forEach((resolve) => resolve())
            }
        })
        this.worker.postMessage('uci')
    }

    async ready() {
        return this.readyPromise
    }

    async analyze(move, depth, onProgress) {
        await this.ready()
        return this.startSearch({
            mode: 'analyze',
            fen: move.before,
            depth,
            playedMove: move.lan.slice(0, 5),
            color: move.color,
            onProgress
        })
    }

    async suggest(fen, depth, onProgress) {
        await this.ready()
        return this.startSearch({ mode: 'suggest', fen, depth, onProgress })
    }

    cancel() {
        if (!this.search) return Promise.resolve()
        return new Promise((resolve) => {
            this.search.cancelled = true
            this.search.cancelWaiters.push(resolve)
            this.worker.postMessage('stop')
        })
    }

    startSearch(options) {
        if (this.search) {
            return Promise.reject(new Error('Stockfish уже выполняет анализ.'))
        }

        return new Promise((resolve, reject) => {
            this.search = {
                ...options,
                resolve,
                reject,
                lines: new Map(),
                deepest: 0,
                stage: 'best',
                cancelled: false,
                cancelWaiters: []
            }
            this.beginSearch(options.fen, options.depth, options.mode === 'analyze' ? 3 : 1)
        })
    }

    beginSearch(fen, depth, multipv, searchMove) {
        this.worker.postMessage(`setoption name MultiPV value ${multipv}`)
        this.worker.postMessage(`position fen ${fen}`)
        this.worker.postMessage(`go depth ${depth}${searchMove ? ` searchmoves ${searchMove}` : ''}`)
    }

    handleMessage(line) {
        if (line === 'uciok') {
            this.worker.postMessage('setoption name Threads value 1')
            this.worker.postMessage('setoption name Hash value 32')
            this.worker.postMessage('isready')
            return
        }
        if (line === 'readyok') {
            this.resolveReady?.()
            this.resolveReady = null
            this.rejectReady = null
            return
        }

        const info = parseUciInfo(line)
        if (info && this.search) {
            if (info.depth > this.search.deepest) {
                this.search.deepest = info.depth
                this.search.lines.clear()
            }
            if (info.depth === this.search.deepest) {
                this.search.lines.set(info.multipv, info)
            }
            this.search.onProgress?.(info.depth)
            return
        }

        if (line.startsWith('bestmove ')) {
            this.handleBestMove(line.split(/\s+/)[1])
        }
    }

    handleBestMove(bestMove) {
        const search = this.search
        if (!search) return
        if (search.cancelled) {
            this.finish({ cancelled: true })
            return
        }

        if (search.mode === 'suggest') {
            const score = this.search.lines.get(1)
            this.finish({
                bestMove,
                bestSan: moveSan(search.fen, bestMove),
                ...toWhiteScore(score ?? { score: 0, mate: null }, search.fen),
                depth: search.depth
            })
            return
        }

        if (search.stage === 'best') {
            search.bestLine = search.lines.get(1)
        }

        const best = search.bestLine
        if (!best) {
            this.finish({ bestSan: null, loss: null, evalScore: null, verdict: 'Нет оценки', grade: '' })
            return
        }

        const played = [...this.search.lines.values()].find(({ move }) => move === search.playedMove)
        if (search.stage === 'best' && !played) {
            search.stage = 'played'
            search.lines.clear()
            search.deepest = 0
            this.beginSearch(search.fen, search.depth, 1, search.playedMove)
            return
        }

        const playedScore = played ?? this.search.lines.get(1)
        const loss = playedScore ? Math.max(0, Math.round(best.score - playedScore.score)) : null
        const quality = loss === null ? null : gradeMoveLoss(loss)
        const sign = search.color === 'w' ? 1 : -1
        const whiteScore = playedScore
            ? { evalScore: playedScore.score * sign, evalMate: playedScore.mate === null ? null : playedScore.mate * sign }
            : { evalScore: null, evalMate: null }

        this.finish({
            bestMove: best.move,
            bestSan: moveSan(search.fen, best.move),
            loss,
            ...whiteScore,
            verdict: quality?.label ?? 'Нет оценки',
            grade: quality?.grade ?? '',
            depth: search.depth
        })
    }

    finish(result) {
        const search = this.search
        this.search = null
        search?.resolve(result)
        search?.cancelWaiters.forEach((resolve) => resolve())
    }
}
