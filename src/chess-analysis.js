import { Chess } from 'chess.js'

export const MAX_PLIES = 400

export function gradeMoveLoss(loss) {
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
