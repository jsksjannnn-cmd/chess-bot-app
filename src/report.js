function csvCell(value) {
    let text = String(value ?? '')
    if (typeof value === 'string' && /^[=+\-@]/.test(text)) text = `'${text}`
    return `"${text.replaceAll('"', '""')}"`
}

export function buildCsv(headers, moves, results) {
    if (moves.length !== results.length || results.some((result) => !result)) {
        throw new Error('Сначала завершите анализ всей партии.')
    }

    const rows = [
        ['Белые', headers.White ?? ''],
        ['Чёрные', headers.Black ?? ''],
        ['Результат', headers.Result ?? '*'],
        [],
        ['№', 'Цвет', 'Ход', 'Лучший ход', 'Оценка хода', 'Потеря, цп', 'Оценка позиции', 'Мат, ходов', 'Глубина']
    ]

    moves.forEach((move, index) => {
        const result = results[index]
        rows.push([
            Math.floor(index / 2) + 1,
            move.color === 'w' ? 'Белые' : 'Чёрные',
            move.san,
            result.bestSan ?? '',
            result.verdict,
            result.loss ?? '',
            result.evalMate === null || result.evalMate === undefined ? result.evalScore ?? '' : '',
            result.evalMate ?? '',
            result.depth ?? ''
        ])
    })

    return `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}`
}
