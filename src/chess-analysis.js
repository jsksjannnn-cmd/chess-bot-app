import { Chess } from 'chess.js'
import { Game as EngineGame } from 'js-chess-engine'

export const MAX_PLIES = 400
export const ENGINE_LEVEL = 3

function getMoveKey(move) {
    const [from, to] = Object.entries(move ?? {})[0] ?? []
    return from && to ? `${from.toLowerCase()}${to.toLowerCase()}` : ''
}

function qualityFor(loss) {
    if (loss <= 10) return { label: 'Лучший ход', grade: 'good' }
    if (loss <= 40) return { label: 'Хорошо', grade: 'good' }
    if (loss <= 100) return { label: 'Неточность', grade: 'bad' }
    if (loss <= 250) return { label: 'Ошибка', grade: 'bad' }
    return { label: 'Грубая ошибка', grade: 'bad' }
}

export function parsePgn(pgn) {
    if (typeof pgn !== 'string' || !pgn.trim()) {
        throw new Error('Вставьте партию в формате PGN.')
    }

    const chess = new Chess()
    try {
        chess.loadPgn(pgn.trim())
    } catch {
        throw new Error('Не удалось разобрать PGN. Проверьте формат записи ходов.')
    }
    const moves = chess.history({ verbose: true })

    if (moves.length === 0) {
        throw new Error('В PGN не найдены ходы партии.')
    }

    if (moves.length > MAX_PLIES) {
        throw new Error(`В партии слишком много ходов. Максимум — ${MAX_PLIES / 2} ходов.`)
    }

    return {
        headers: chess.getHeaders(),
        moves: moves.map(({ before, after, color, from, to, lan, san }) => ({
            before,
            after,
            color,
            from,
            to,
            lan,
            san
        }))
    }
}

export function analyzeMove(move, level = ENGINE_LEVEL) {
    if (![2, 3, 4].includes(level)) {
        throw new Error('Выберите один из доступных уровней анализа.')
    }

    const result = new EngineGame(move.before).ai({
        level,
        play: false,
        analysis: true,
        ttSizeMB: 1
    })
    const candidates = result.analysis ?? []
    const best = candidates[0]

    if (!best) {
        return {
            bestSan: null,
            loss: null,
            evalScore: null,
            verdict: 'Нет оценки',
            grade: ''
        }
    }

    const playedKey = move.lan.slice(0, 4)
    const played = candidates.find(({ move: candidate }) => getMoveKey(candidate) === playedKey)
    const bestKey = getMoveKey(best.move)
    const position = new Chess(move.before)
    const legalMoves = position.moves({ verbose: true })
    const bestSan = legalMoves.find(({ from, to }) => `${from}${to}` === bestKey)?.san ?? null

    if (!played) {
        return {
            bestSan,
            loss: null,
            evalScore: null,
            verdict: 'Нет оценки',
            grade: '',
            depth: result.depth
        }
    }

    const loss = Math.max(0, Math.round(
        move.color === 'w' ? best.score - played.score : played.score - best.score
    ))
    const quality = qualityFor(loss)

    return {
        bestSan,
        loss,
        evalScore: played.score,
        verdict: quality.label,
        grade: quality.grade,
        depth: result.depth
    }
}
