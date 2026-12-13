import test from 'node:test'
import assert from 'node:assert/strict'
import { gradeMoveLoss, parsePgn } from '../src/chess-analysis.js'
import { buildCsv } from '../src/report.js'
import { parseUciInfo } from '../src/stockfish.js'

test('parsePgn reads headers and legal move history', () => {
    const game = parsePgn('[White "Ada"]\n[Black "Babbage"]\n\n1. e4 e5 2. Nf3 Nc6 *')

    assert.equal(game.headers.White, 'Ada')
    assert.equal(game.headers.Black, 'Babbage')
    assert.deepEqual(game.moves.map(({ san }) => san), ['e4', 'e5', 'Nf3', 'Nc6'])
    assert.equal(game.moves[0].before.split(' ')[1], 'w')
})

test('parsePgn rejects empty and move-free input', () => {
    assert.throws(() => parsePgn('  '), /Вставьте партию/)
    assert.throws(() => parsePgn('[Event "Empty"]\n\n*'), /не найдены ходы/)
    assert.throws(() => parsePgn('not a pgn'), /Проверьте формат записи ходов/)
})

test('gradeMoveLoss assigns move-quality bands', () => {
    assert.equal(gradeMoveLoss(0).label, 'Лучший ход')
    assert.equal(gradeMoveLoss(40).label, 'Хорошо')
    assert.equal(gradeMoveLoss(41).label, 'Неточность')
    assert.equal(gradeMoveLoss(150).label, 'Ошибка')
    assert.equal(gradeMoveLoss(251).label, 'Грубая ошибка')
})

test('parseUciInfo reads Stockfish centipawn, mate, depth and principal variation', () => {
    assert.deepEqual(
        parseUciInfo('info depth 14 seldepth 18 multipv 2 score cp -23 nodes 200 pv e7e5 g1f3'),
        { depth: 14, multipv: 2, score: -23, mate: null, move: 'e7e5' }
    )
    assert.deepEqual(
        parseUciInfo('info depth 9 score mate -3 pv e8g8'),
        { depth: 9, multipv: 1, score: -29700, mate: -3, move: 'e8g8' }
    )
    assert.equal(parseUciInfo('bestmove e2e4'), null)
})

test('buildCsv exports completed recommendations and guards spreadsheet formulas', () => {
    const game = parsePgn('[White "=1+1"]\n\n1. e4 *')
    const result = {
        bestSan: 'e4',
        loss: 0,
        evalScore: 30,
        verdict: 'Лучший ход',
        grade: 'good',
        depth: 8
    }
    const csv = buildCsv(game.headers, game.moves, [result])

    assert.ok(csv.startsWith('\uFEFF'))
    assert.match(csv, /"'=1\+1"/)
    assert.match(csv, /"e4"/)
    assert.throws(() => buildCsv(game.headers, game.moves, []), /завершите анализ/)
})
